import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import {
  STAGES,
  spineWidthInches,
  postUploadStatus,
  pickActive,
  runPreflight,
} from '../../shared/productionStages.ts';

function fail(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}

// Collect the version tokens currently recorded across a book's non-Archived
// stages (Cover/Interior file_version, ReadAlong file_version + secondary).
function collectVersions(stagesArr) {
  const out = new Set();
  for (const s of stagesArr || []) {
    if (!s || s.status === 'Archived') continue;
    if (s.file_version) out.add(s.file_version);
    if (s.secondary_file_version) out.add(s.secondary_file_version);
  }
  return out;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return fail('admin only', 403);
    const body = await req.json().catch(() => ({}));
    const { bookId, stage, fileName, fileUri, version, timings, pageCount, fileKind } = body || {};
    if (!bookId) return fail('bookId required');
    if (!STAGES.includes(stage)) return fail('invalid stage');
    if (stage === 'Release') return fail('Release stage has no file upload; use setReleaseStatus');
    if (!version || !String(version).trim()) return fail('Version number is required for every upload');
    if (!fileName || !fileUri) return fail('fileName and fileUri are required');
    const kind = fileKind || 'primary';
    if (kind !== 'primary' && kind !== 'timing') return fail('invalid fileKind');
    if (kind === 'timing' && stage !== 'ReadAlong') return fail('timing fileKind only valid for ReadAlong');

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
    if (!book) return fail('book not found', 404);

    const pages = await base44.asServiceRole.entities.BookPage.filter({ bookId }, null, 2000);
    const pageList = pages || [];
    const interiorPageCount = pageList.length || book.pageCount || (typeof pageCount === 'number' ? pageCount : 0);

    const existing = await base44.asServiceRole.entities.ProductionStage.filter({ bookId, stage }, null, 50);
    const prev = pickActive(existing);
    const reviewer = user.email || user.id;
    const versionStr = String(version).trim();

    // Resolve the timings array: from this payload (timing upload) or the stored record.
    let timingsArr = null;
    if (kind === 'timing') {
      timingsArr = Array.isArray(timings) ? timings : null;
    } else if (prev && prev.timings) {
      try { timingsArr = JSON.parse(prev.timings); } catch { timingsArr = null; }
    }

    const masterAudioPresent = kind === 'primary' ? true : !!(prev && prev.file_url);
    const timingFilePresent = kind === 'timing' ? true : !!(prev && prev.secondary_file_url);

    const checks = runPreflight(stage, {
      fileName: kind === 'timing' ? (prev ? prev.file_name : fileName) : fileName,
      fileUri,
      interiorPageCount,
      book,
      timings: timingsArr,
      masterAudioPresent,
      timingFilePresent,
      pages: pageList,
    });

    // Rule 3: version numbers across the package must match. Compare this
    // upload's version against every other non-Archived stage's recorded version.
    let versionMismatch = false;
    const allStages = await base44.asServiceRole.entities.ProductionStage.filter({ bookId }, null, 50);
    const others = (allStages || []).filter((s) => s && s.stage !== stage && s.status !== 'Archived');
    const otherVersions = collectVersions(others);
    if (otherVersions.size > 0 && !otherVersions.has(versionStr)) {
      versionMismatch = true;
      checks.push({
        key: 'version_match',
        label: 'Version matches package',
        result: 'fail',
        detail: `This file is ${versionStr} but other stages are ${Array.from(otherVersions).join(', ')}`,
        correction: 'All files for the same release must share the same version number (v01/v02/...).',
        severity: 'Blocker',
      });
    }

    const hasFail = checks.some((c) => c.result === 'fail');
    const newStatus = postUploadStatus(stage, hasFail);
    const preflightResults = JSON.stringify({ checks, runAt: new Date().toISOString(), version: versionStr });

    const update = {
      status: newStatus,
      preflight_results: preflightResults,
      approved_by: null,
      approved_date: null,
    };
    if (kind === 'primary') {
      update.file_version = versionStr;
      update.file_url = fileUri;
      update.file_name = fileName;
    } else {
      update.secondary_file_url = fileUri;
      update.secondary_file_name = fileName;
      update.secondary_file_version = versionStr;
      update.timings = timingsArr ? JSON.stringify(timingsArr) : '';
    }

    if (prev) {
      await base44.asServiceRole.entities.ProductionStage.update(prev.id, update);
    } else {
      await base44.asServiceRole.entities.ProductionStage.create({
        bookId,
        stage,
        status: newStatus,
        file_version: kind === 'primary' ? versionStr : '',
        file_url: kind === 'primary' ? fileUri : '',
        file_name: kind === 'primary' ? fileName : '',
        secondary_file_url: kind === 'timing' ? fileUri : '',
        secondary_file_name: kind === 'timing' ? fileName : '',
        secondary_file_version: kind === 'timing' ? versionStr : '',
        timings: timingsArr ? JSON.stringify(timingsArr) : '',
        preflight_results: preflightResults,
      });
    }

    // Auto-resolve open auto-generated issues (no owner) for this stage on pass.
    if (!hasFail) {
      const openIssues = await base44.asServiceRole.entities.ProductionIssue.filter({ bookId, stage, status: 'Open' }, null, 200);
      for (const iss of (openIssues || [])) {
        if (!iss.owner) {
          await base44.asServiceRole.entities.ProductionIssue.update(iss.id, { status: 'Resolved', resolved_date: new Date().toISOString() });
        }
      }
    }
    // Create an issue for each failed auto-check (Blocker/Major).
    for (const c of checks) {
      if (c.result === 'fail') {
        await base44.asServiceRole.entities.ProductionIssue.create({
          bookId,
          stage,
          severity: c.severity || 'Major',
          location: c.key,
          description: c.detail || c.label,
          recommended_correction: c.correction || '',
          mismatch_type: c.key === 'version_match' ? 'version' : (c.key === 'page_count_consistency' || c.key === 'spine_match' ? 'page_count' : ''),
          reviewer,
          status: 'Open',
        });
      }
    }

    // Interior replacement rule: reset Cover + ReadAlong to "Needs Fixes" and
    // open a re-verification task on each (spine re-check / sync re-check).
    if (stage === 'Interior') {
      for (const resetStage of ['Cover', 'ReadAlong']) {
        const rs = await base44.asServiceRole.entities.ProductionStage.filter({ bookId, stage: resetStage }, null, 10);
        const active = pickActive(rs);
        if (active) {
          await base44.asServiceRole.entities.ProductionStage.update(active.id, {
            status: 'Needs Fixes',
            approved_by: null,
            approved_date: null,
          });
        }
        await base44.asServiceRole.entities.ProductionIssue.create({
          bookId,
          stage: resetStage,
          severity: 'Major',
          location: resetStage === 'Cover' ? 'spine' : 'sync',
          mismatch_type: resetStage === 'Cover' ? 'spine' : 'sync',
          description:
            resetStage === 'Cover'
              ? `Spine re-check required after interior change (${versionStr.startsWith("v") ? versionStr : `v${versionStr}`})`
              : `Re-check sync markers against new interior pages (${versionStr.startsWith("v") ? versionStr : `v${versionStr}`})`,
          recommended_correction:
            resetStage === 'Cover'
              ? 'Re-run cover preflight; confirm spine width matches the new page count.'
              : 'Re-check ReadAlong sync markers against the new interior pages.',
          reviewer,
          status: 'Open',
        });
      }
    }

    return Response.json({
      stage,
      status: newStatus,
      checks,
      interiorPageCount,
      versionMismatch,
      spineWidthInches: spineWidthInches(interiorPageCount),
    });
  } catch (error) {
    return internalError(error, "uploadProductionFile");
  }
}