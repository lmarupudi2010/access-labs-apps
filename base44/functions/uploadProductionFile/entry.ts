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
  const fileName = ctx.fileName || '';
  const lower = fileName.toLowerCase();
  const interiorPageCount = ctx.interiorPageCount;
  const book = ctx.book;
  switch (item.key) {
    case 'file_present':
      return pass(item, 'File uploaded');
    case 'file_type':
      if (stage === 'Cover') {
        const ok = lower.endsWith('.pdf') || /\.(jpg|jpeg|png)$/.test(lower);
        return ok
          ? pass(item, 'Valid cover file type')
          : failCheck(item, 'Cover must be PDF or JPG/PNG', 'Re-upload as Cover_Print.pdf or Cover_Web.jpg/png', 'Major');
      }
      if (stage === 'Interior') {
        const ok = lower.endsWith('.pdf') || lower.endsWith('.epub');
        return ok
          ? pass(item, 'Valid interior file type')
          : failCheck(item, 'Interior must be PDF or EPUB', 'Re-upload as Interior_Print.pdf or Interior.epub', 'Major');
      }
      if (stage === 'ReadAlong') {
        const ok = /\.(mp3|wav)$/.test(lower);
        return ok
          ? pass(item, 'Valid narration file type')
          : failCheck(item, 'Narration must be MP3 or WAV', 'Re-upload Narration_Master.mp3', 'Major');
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
      return /narration_master|master/i.test(fileName) || ctx.fileUri
        ? pass(item, 'Master narration present')
        : failCheck(item, 'Narration_Master file missing', 'Upload Narration_Master.mp3/wav', 'Major');
    case 'timings_present':
      return ctx.timings
        ? pass(item, 'Timings provided')
        : failCheck(item, 'ReadAlong_Timings missing', 'Provide ReadAlong_Timings.json', 'Major');
    case 'timings_per_page': {
      if (!ctx.timings) return failCheck(item, 'No timings', `Add timings for all ${interiorPageCount} pages`, 'Major');
      const count = Array.isArray(ctx.timings) ? ctx.timings.length : Object.keys(ctx.timings).length;
      return count >= interiorPageCount
        ? pass(item, `${count} timing entries for ${interiorPageCount} pages`)
        : failCheck(item, `Only ${count} timing entries for ${interiorPageCount} pages`, `Add timings for all ${interiorPageCount} pages`, 'Major');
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
    const { bookId, stage, fileName, fileUri, version, timings, pageCount } = body || {};
    if (!bookId) return fail('bookId required');
    if (!STAGES.includes(stage)) return fail('invalid stage');
    if (stage === 'Release') return fail('Release stage has no file upload; use setReleaseStatus');
    if (!version || !String(version).trim()) return fail('Version number is required for every upload');
    if (!fileName || !fileUri) return fail('fileName and fileUri are required');

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
    if (!book) return fail('book not found', 404);

    const pages = await base44.asServiceRole.entities.BookPage.filter({ bookId }, null, 2000);
    const pageList = pages || [];
    const interiorPageCount = pageList.length || book.pageCount || (typeof pageCount === 'number' ? pageCount : 0);

    const checks = runChecklist(stage, { fileName, fileUri, interiorPageCount, book, timings, pages: pageList });
    const hasFail = checks.some((c) => c.result === 'fail');
    const newStatus = hasFail ? (stage === 'ReadAlong' ? 'Audio uploaded' : 'Uploaded') : postUploadStatus(stage);
    const preflightResults = JSON.stringify({ checks, runAt: new Date().toISOString(), version: String(version).trim() });

    const existing = await base44.asServiceRole.entities.ProductionStage.filter({ bookId, stage }, null, 50);
    const prev = existing && existing[0];
    const reviewer = user.email || user.id;

    if (prev) {
      await base44.asServiceRole.entities.ProductionStage.update(prev.id, {
        status: newStatus,
        file_version: String(version).trim(),
        file_url: fileUri,
        file_name: fileName,
        preflight_results: preflightResults,
        approved_by: null,
        approved_date: null,
      });
    } else {
      await base44.asServiceRole.entities.ProductionStage.create({
        bookId,
        stage,
        status: newStatus,
        file_version: String(version).trim(),
        file_url: fileUri,
        file_name: fileName,
        preflight_results: preflightResults,
      });
    }

    // Record an issue for each failed auto-check.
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

    // Interior replacement rule: reset Cover + ReadAlong, flag for re-verification.
    if (stage === 'Interior') {
      for (const resetStage of ['Cover', 'ReadAlong']) {
        const rs = await base44.asServiceRole.entities.ProductionStage.filter({ bookId, stage: resetStage }, null, 10);
        if (rs && rs[0]) {
          const resetStatus = rs[0].file_url
            ? (resetStage === 'Cover' ? 'Uploaded' : 'Audio uploaded')
            : 'Draft';
          await base44.asServiceRole.entities.ProductionStage.update(rs[0].id, {
            status: resetStatus,
            approved_by: null,
            approved_date: null,
          });
        }
        await base44.asServiceRole.entities.ProductionIssue.create({
          bookId,
          stage: resetStage,
          severity: 'Major',
          location: resetStage === 'Cover' ? 'spine' : 'sync',
          description: `Re-verification required after interior replacement (v${String(version).trim()})`,
          recommended_correction: resetStage === 'Cover'
            ? 'Re-run cover preflight; confirm spine width matches new page count.'
            : 'Re-check ReadAlong sync markers against new interior pages.',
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