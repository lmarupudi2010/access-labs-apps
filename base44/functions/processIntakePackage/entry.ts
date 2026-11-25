import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { secrets } from 'base44:runtime';
import { secureEquals } from '../../shared/secureCompare.ts';
import { scanIntakePackages } from '../../shared/driveIntake.ts';
import { ingestPackage } from '../../shared/bookIngest.ts';
import { ARCHIVED_STATUS } from '../../shared/productionStages.ts';
import {
  syncVersionMismatchIssues,
  recomputeBookState,
} from '../../shared/intakeAutomations.ts';
import {
  pickHighestVersionCsv,
  downloadText,
  parseMetadataCsv,
  parseQaLogCsv,
  buildFileRecords,
  replaceIntakeFiles,
  importQaIssues,
  createSpineRecheckIssue,
  upsertIntakeBook,
} from '../../shared/intakeReview.ts';

// Zapier-compatible intake processor. Scans the Drive intake folder
// (Books_Upload_Ready) via the app's Google Drive connector and processes every
// NNN_Title-Name package CSV-first: Metadata_vNN.csv is the source of truth for
// title details + expected per-file versions, QA_Log_vNN.csv holds review
// findings. For each package it:
//   - ingests the production files (publish-flow Book + stages) on a new version
//   - upserts a Books dashboard record (by book_id = intake folder id)
//   - replaces the Files records for the book (joined by book_id)
//   - imports QA_Log rows into QA_Issues (notes preserved, Pending kept)
//   - flags a Cover spine-recheck QA_Issue when interior_version changes
//   - runs the shared automation rules: reconciles Version-mismatch QA_Issues
//     (rule 2) and recomputes blocking_issues + approval_ready + missing_files
//     (rules 3 + 4). Status is set by rule 1 at creation; Approved is gated by
//     setIntakeBookStatus (rule 5).
//
// Triggered by the Intake Dashboard (admin SDK call) or an external automation
// service: POST { folder_id?, title_id?, secret? } to
// /functions/processIntakePackage. Defaults to a full intake-folder scan.


export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({})) || {};

    // Auth: admin SDK calls pass; external (Zapier) calls require the shared
    // secret when INTAKE_WEBHOOK_SECRET is configured.
    const user = await base44.auth.me().catch(() => null);
    const isAdmin = !!(user && user.role === 'admin');
    let webhookSecret = '';
    try {
      webhookSecret = secrets.get('INTAKE_WEBHOOK_SECRET') || '';
    } catch {}
    if (!isAdmin) {
      if (!webhookSecret || !(await secureEquals(body.secret, webhookSecret))) {
        return Response.json({ error: 'unauthorized' }, { status: 401 });
      }
    }

    const folderId = body.folder_id || null;
    const titleFilter = body.title_id || null;

    // With no folder id — or one that no longer exists on Drive — the scan falls
    // back to the intake root found by name.
    const { groups, uploadRootFound } = await scanIntakePackages(
      base44,
      folderId ? { rootFolderId: folderId } : {}
    );
    if (!uploadRootFound) {
      return Response.json({ status: 'no_root', folderId, results: [] });
    }

    let packages = groups;
    if (titleFilter) {
      packages = groups.filter((g) => g.titleId === titleFilter);
      if (packages.length === 0) {
        return Response.json({ status: 'title_not_found', titleId: titleFilter, results: [] });
      }
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const reviewer = isAdmin ? (user.email || user.id || 'admin-intake') : 'external-intake';

    const results = [];
    for (const pkg of packages) {
      // bookKey = intake folder id (the join key across Books/Files/QA_Issues).
      const bookKey = pkg.titleId;
      const base = { titleId: pkg.titleId, title: pkg.title, matchedBookId: pkg.matchedBookId || null };
      try {
        // --- CSV-first: read Metadata + QA log (highest version only) -----
        const metaFile = pickHighestVersionCsv(pkg.folders['05_Metadata'] || [], 'Metadata');
        const qaFile =
          pickHighestVersionCsv(pkg.folders['06_QA'] || [], 'QA_Log') ||
          pickHighestVersionCsv(pkg.folders['06_QA'] || [], 'QA_');
        let metadata = {};
        if (metaFile) {
          try {
            metadata = parseMetadataCsv(await downloadText(auth, metaFile.id, metaFile.name));
          } catch {}
        }
        let qaEntries = [];
        if (qaFile) {
          try {
            qaEntries = parseQaLogCsv(await downloadText(auth, qaFile.id, qaFile.name));
          } catch {}
        }

        // --- Idempotent ingest (publish-flow Book + stages) on new version --
        const pkgVersion =
          metadata.qa_version || Object.values(pkg.versions || {}).find((v) => v) || null;
        const stages = await base44.asServiceRole.entities.ProductionStage.filter(
          { title_id: pkg.titleId },
          null,
          50
        );
        const activeStages = (stages || []).filter((s) => s.status !== ARCHIVED_STATUS);
        const alreadyIngested = pkgVersion
          ? activeStages.some((s) => s.file_version === pkgVersion)
          : activeStages.length > 0;
        let bookId = pkg.matchedBookId || (activeStages[0] && activeStages[0].bookId) || null;
        if (!alreadyIngested) {
          const out = await ingestPackage(base44, {
            bookId,
            titleId: pkg.titleId,
            folders: pkg.folders,
            reviewer,
          });
          bookId = out.bookId;
        }
        if (!bookId) {
          results.push({ ...base, status: 'error', error: 'No book resolved' });
          continue;
        }

        // --- Build File records + missing list ----------------------------
        const { records: fileRecords, missing } = buildFileRecords(pkg, metadata);
        const missingFilesText = missing.join(', ');

        // --- Detect interior_version change for the spine recheck ---------
        const existingBooks = await base44.asServiceRole.entities.Books.filter(
          { book_id: bookKey },
          null,
          5
        );
        const existing = (existingBooks || [])[0] || null;
        const newInteriorVersion =
          metadata.interior_version || (pkg.versions || {})['02_Interior'] || '';
        const interiorChanged = !!(
          existing &&
          existing.interior_version &&
          existing.interior_version !== newInteriorVersion &&
          newInteriorVersion
        );

        // --- Upsert Books (rule 1 sets status on create) -----------------
        const booksId = await upsertIntakeBook(base44, {
          book_id: bookKey,
          title: metadata.title || pkg.title,
          subtitle: metadata.subtitle || '',
          series: metadata.series || '',
          volume: metadata.volume || 0,
          author: metadata.author || '',
          illustrator: metadata.illustrator || '',
          language: metadata.language || 'en',
          isbn_print: metadata.isbn_print || '',
          isbn_digital: metadata.isbn_digital || '',
          trim_size: metadata.trim_size || '',
          page_count: metadata.page_count || 0,
          reading_level: metadata.reading_level || '',
          age_range: metadata.age_range || '',
          publisher: metadata.publisher || '',
          drive_folder: metadata.drive_folder || ('Books_Upload_Ready/' + pkg.titleId),
          cover_version: metadata.cover_version || (pkg.versions || {})['01_Cover'] || '',
          interior_version: newInteriorVersion,
          audio_version: metadata.audio_version || (pkg.versions || {})['03_Audio'] || '',
          timing_version: metadata.timing_version || (pkg.versions || {})['04_Timing'] || '',
          qa_version: metadata.qa_version || (pkg.versions || {})['06_QA'] || '',
          missing_files: missingFilesText,
          blocking_issues: 0,
          approval_ready: false,
        });

        // --- Replace Files, import QA issues, spine recheck ---------------
        await replaceIntakeFiles(base44, bookKey, fileRecords);
        await importQaIssues(base44, bookKey, qaEntries);
        if (interiorChanged) await createSpineRecheckIssue(base44, bookKey);

        // --- Shared automation rules (rules 2 + 3 + 4) -------------------
        const sync = await syncVersionMismatchIssues(base44, bookKey);
        const state = await recomputeBookState(base44, bookKey);

        results.push({
          ...base,
          status: alreadyIngested ? 'updated' : 'ingested',
          bookId,
          booksId,
          bookKey,
          missingFiles: missing,
          blockingIssues: state ? state.blocking_issues : 0,
          approvalReady: state ? state.approval_ready : false,
          mismatchIssuesCreated: sync.created,
          mismatchIssuesClosed: sync.closed,
          qaEntries: qaEntries.length,
        });
      } catch (e) {
        results.push({ ...base, status: 'error', error: e.message });
      }
    }

    return Response.json({ status: 'processed', folderId, total: packages.length, results });
  } catch (error) {
    return internalError(error, "processIntakePackage");
  }
}