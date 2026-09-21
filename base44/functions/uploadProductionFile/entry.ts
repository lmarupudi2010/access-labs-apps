import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import {
  STAGES,
  CHECKLIST,
  spineWidthInches,
  postUploadStatus,
} from '../../shared/productionStages.ts';

function fail(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}
function pass(item, detail) {
  return { key: item.key, label: item.label, result: 'pass', detail };
}
function failCheck(item, detail, correction, severity) {
  return { key: item.key, label: item.label, result: 'fail', detail, correction, severity };
}
function manual(item) {
  return { key: item.key, label: item.label, result: 'manual', detail: 'Requires manual verification' };
}

function runChecklist(stage, ctx) {
  const out = [];
  for (const item of CHECKLIST[stage]) {
    if (!item.auto) {
      out.push(manual(item));
      continue;
    }
    out.push(evaluate(item, stage, ctx));
  }
  return out;
}

function evaluate(item, stage, ctx) {
  const fileName = (ctx.fileName || '').toLowerCase();
  const interiorPageCount = ctx.interiorPageCount;
  const book = ctx.book;
  switch (item.key) {
    case 'file_present':
      return pass(item, 'File uploaded');
    case 'file_type':
      if (stage === 'Cover') {
        return fileName.endsWith('.pdf') || /\.(jpg|jpeg|png)$/.test(fileName)
          ? pass(item, 'Valid cover file type')
          : failCheck(item, 'Cover must be PDF or JPG/PNG', 'Re-upload as Cover_Print.pdf or Cover_Web.jpg/png', 'Major');
      }
      if (stage === 'Interior') {
        return fileName.endsWith('.pdf') || fileName.endsWith('.epub')
          ? pass(item, 'Valid interior file type')
          : failCheck(item, 'Interior must be PDF or EPUB', 'Re-upload as Interior_Print.pdf or Interior.epub', 'Major');
      }
      if (stage === 'ReadAlong') {
        return ctx.masterAudioPresent
          ? pass(item, 'Master narration uploaded')
          : failCheck(item, 'Narration_Master file missing', 'Upload Narration_Master.mp3/wav', 'Blocker');
      }
      return pass(item, 'ok');
    case 'spine_width': {
      const sw = spineWidthInches(interiorPageCount);
      return pass(item, `Expected spine width ${sw}" for ${interiorPageCount} pages (white paper)`);
    }
    case 'page_count_consistency': {
      const bookPc = book.pageCount;
      if (!bookPc) return pass(item, `Interior page count ${interiorPageCount} recorded`);
      return bookPc === interiorPageCount
        ? pass(item, 'Cover and interior page counts match')
        : failCheck(item, `Cover expects ${bookPc} pages, interior has ${interiorPageCount}`, 'Update cover spine or interior to match', 'Blocker');
    }
    case 'page_count':
      return interiorPageCount > 0
        ? pass(item, `${interiorPageCount} pages`)
        : failCheck(item, 'No interior pages found', 'Import interior pages first', 'Blocker');
    case 'pages_in_order': {
      const nums = (ctx.pages || []).map((p) => p.pageNumber).filter((n) => n > 0).sort((a, b) => a - b);
      let ok = nums.length > 0;
      for (let i = 0; i < nums.length; i++) {
        if (nums[i] !== i + 1) { ok = false; break; }
      }
      return ok
        ? pass(item, `${nums.length} pages in sequential order`)
        : failCheck(item, 'Pages not sequential', 'Re-import interior with sequential page numbers', 'Major');
    }
    case 'spine_match': {
      const bookPc = book.pageCount;
      if (!bookPc) return pass(item, 'No cover page count declared yet');
      return bookPc === interiorPageCount
        ? pass(item, 'Interior matches cover spine')
        : failCheck(item, `Interior ${interiorPageCount} vs cover ${bookPc}`, 'Re-verify cover spine', 'Blocker');
    }
    case 'master_narration':
      return ctx.masterAudioPresent
        ? pass(item, 'Master narration file uploaded')
        : failCheck(item, 'Narration_Master file missing', 'Upload Narration_Master.mp3/wav', 'Blocker');
    case 'timings_present':
      return (ctx.timingFilePresent && ctx.timings)
        ? pass(item, 'Timing file uploaded')
        : failCheck(item, 'ReadAlong_Timings file missing', 'Upload ReadAlong_Timings.csv/json', 'Blocker');
    case 'timings_per_page': {
      const pc = book.pageCount || interiorPageCount;
      if (!ctx.timings) return failCheck(item, 'No timings provided', `Add timings for all ${pc} pages`, 'Blocker');
      const entries = Array.isArray(ctx.timings) ? ctx.timings : Object.values(ctx.timings || {});
      const have = new Set(entries.map((e) => Number(e && e.page)).filter((n) => n > 0));
      const missing = [];
      for (let i = 1; i <= pc; i++) if (!have.has(i)) missing.push(i);
      if (missing.length === 0) return pass(item, `All ${pc} pages have timing markers`);
      const list = missing.slice(0, 60).join(', ');
      return failCheck(
        item,
        `Pages missing audio/timing: ${list}${missing.length > 60 ? ' …' : ''}`,
        `Add timing markers for pages: ${list}`,
        'Blocker'
      );
    }
    default:
      return pass(item, 'ok');
  }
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
    const prev = existing && existing[0];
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

    const checks = runChecklist(stage, {
      fileName: kind === 'timing' ? (prev ? prev.file_name : fileName) : fileName,
      fileUri,
      interiorPageCount,
      book,
      timings: timingsArr,
      masterAudioPresent,
      timingFilePresent,
      pages: pageList,
    });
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
        if (rs && rs[0]) {
          await base44.asServiceRole.entities.ProductionStage.update(rs[0].id, {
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
          description:
            resetStage === 'Cover'
              ? `Spine re-check required after interior change (v${versionStr})`
              : `Re-check sync markers against new interior pages (v${versionStr})`,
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
      spineWidthInches: spineWidthInches(interiorPageCount),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}