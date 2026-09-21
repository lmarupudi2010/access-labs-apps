import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { secrets } from 'base44:runtime';
import { scanIntakePackages } from '../../shared/driveIntake.ts';
import { ingestPackage } from '../../shared/bookIngest.ts';
import { ARCHIVED_STATUS } from '../../shared/productionStages.ts';
import {
  pickHighestVersionCsv,
  downloadText,
  parseMetadataCsv,
  parseQaLogCsv,
  crossCheckVersions,
  reconcileQaIssues,
  reconcileCrossCheckIssues,
  countIssues,
  derivePublicationStatus,
  reviewStageSummary,
  upsertBookPackage,
} from '../../shared/intakeReview.ts';

// Zapier-compatible intake processor. Scans the Drive intake folder
// (Books_Upload_Ready) via the app's Google Drive connector and processes every
// NNN_Title-Name package CSV-first: Metadata_vNN.csv is the source of truth for
// title details + expected per-file versions, QA_Log_vNN.csv holds review
// findings. Version fields are cross-checked against the actual filename
// versions (mismatch = Blocker), QA-log entries are reconciled onto the
// tracker, and a BookPackage dashboard record is upserted per book. Files are
// ingested (downloaded, staged, preflighted) only when a new version arrives —
// re-running for the same version updates issues + the dashboard record without
// re-creating stages, so approvals are preserved.
//
// Triggered by the Intake Dashboard (admin SDK call) or an external automation
// service: POST { folder_id?, title_id?, secret? } to
// /functions/processIntakePackage. Defaults to a full intake-folder scan.

const DEFAULT_INTAKE_FOLDER_ID = '1pBGQRHZD2_OrhyQArz8Z_NA0y84Pd8VY';

const TYPE_BY_FOLDER = {
  '01_Cover': { type: 'Cover', prefixes: ['Cover_'] },
  '02_Interior': { type: 'Interior', prefixes: ['Interior_'] },
  '03_Audio': { type: 'Narration', prefixes: ['Narration_'] },
  '04_Timing': { type: 'Timing', prefixes: ['Timing_', 'ReadAlong_Timing'] },
  '05_Metadata': { type: 'Metadata', prefixes: ['Metadata'] },
  '06_QA': { type: 'QA', prefixes: ['QA_'] },
};

function buildFilesSummary(folders) {
  const files = {};
  for (const [folderKey, { type, prefixes }] of Object.entries(TYPE_BY_FOLDER)) {
    const present = folders[folderKey] || [];
    files[type] = present
      .filter((f) =>
        prefixes.some((p) => String(f.name || '').toLowerCase().startsWith(p.toLowerCase()))
      )
      .map((f) => ({ name: f.name, version: f.version }));
  }
  return files;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({})) || {};

    // Auth: admin SDK calls pass; external (Zapier) calls require the shared
    // secret when INTAKE_WEBHOOK_SECRET is configured. With no secret set the
    // endpoint is open (simple Zapier webhook) — the intake is idempotent.
    const user = await base44.auth.me().catch(() => null);
    const isAdmin = !!(user && user.role === 'admin');
    let webhookSecret = '';
    try {
      webhookSecret = secrets.get('INTAKE_WEBHOOK_SECRET') || '';
    } catch {}
    if (!isAdmin && webhookSecret && body.secret !== webhookSecret) {
      return Response.json({ error: 'invalid secret' }, { status: 401 });
    }

    const folderId = body.folder_id || DEFAULT_INTAKE_FOLDER_ID;
    const titleFilter = body.title_id || null;

    const { groups, uploadRootFound } = await scanIntakePackages(base44, {
      rootFolderId: folderId,
    });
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
      const base = {
        titleId: pkg.titleId,
        title: pkg.title,
        matchedBookId: pkg.matchedBookId || null,
        files: buildFilesSummary(pkg.folders),
        versionMatch: pkg.versionMatch,
        missingFolders: pkg.missingFolders,
        missingFiles: pkg.missingFiles,
        audioSubstitute: pkg.audioSubstitute,
      };

      try {
        // --- CSV-first: read Metadata + QA log (highest version only) -----
        const metadataFiles = pkg.folders['05_Metadata'] || [];
        const qaFiles = pkg.folders['06_QA'] || [];
        const metaFile = pickHighestVersionCsv(metadataFiles, 'Metadata');
        const qaFile =
          pickHighestVersionCsv(qaFiles, 'QA_Log') || pickHighestVersionCsv(qaFiles, 'QA_');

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

        // --- Cross-check metadata version fields vs filename versions -----
        const mismatches = crossCheckVersions(metadata, pkg.versions || {});

        // --- Idempotent ingest: only on a new version --------------------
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

        // --- Reconcile QA-log + version cross-check issues ---------------
        await reconcileQaIssues(base44, bookId, pkg.titleId, qaEntries, reviewer);
        await reconcileCrossCheckIssues(base44, bookId, pkg.titleId, mismatches, reviewer);

        // --- Counts + derived publication status ------------------------
        const { open, blocking } = await countIssues(base44, bookId);
        const fresh = await base44.asServiceRole.entities.ProductionStage.filter(
          { bookId, title_id: pkg.titleId },
          null,
          50
        );
        const freshActive = (fresh || []).filter((s) => s.status !== ARCHIVED_STATUS);
        const publicationStatus = derivePublicationStatus(freshActive, pkg.missingFiles, blocking);

        // --- Upsert BookPackage dashboard record ------------------------
        await upsertBookPackage(base44, {
          book_id: bookId,
          title: metadata.title || pkg.title,
          series: metadata.series || '',
          volume: metadata.volume || '',
          language: metadata.language || 'en',
          trim_size: metadata.trim_size || '',
          page_count: Number(metadata.page_count) || 0,
          age_range: metadata.age_range || '',
          publication_status: publicationStatus,
          cover_version: metadata.cover_version || (pkg.versions || {})['01_Cover'] || '',
          interior_version: metadata.interior_version || (pkg.versions || {})['02_Interior'] || '',
          audio_version: metadata.audio_version || (pkg.versions || {})['03_Audio'] || '',
          timing_version: metadata.timing_version || (pkg.versions || {})['04_Timing'] || '',
          qa_version: metadata.qa_version || (pkg.versions || {})['06_QA'] || '',
          drive_folder: pkg.titleId,
          last_updated: new Date().toISOString(),
          missing_files: pkg.missingFiles,
          open_issues_count: open,
          blocking_issues_count: blocking,
          review_stage_summary: reviewStageSummary(qaEntries),
        });

        results.push({
          ...base,
          status: alreadyIngested ? 'updated' : 'ingested',
          bookId,
          metadata: { title: metadata.title || '', publication_status: metadata.publication_status || '' },
          versionMismatches: mismatches,
          qaEntries: qaEntries.length,
          openIssues: open,
          blockingIssues: blocking,
          publicationStatus,
        });
      } catch (e) {
        results.push({ ...base, status: 'error', error: e.message });
      }
    }

    return Response.json({ status: 'processed', folderId, total: packages.length, results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}