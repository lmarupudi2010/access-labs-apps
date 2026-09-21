import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import {
  TERMINAL_STATUS,
  STATUS_FLOW,
  rejectStatus,
} from '../../shared/productionStages.ts';

function fail(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return fail('admin only', 403);
    const body = await req.json().catch(() => ({}));
    const { bookId, stage, result, notes, action } = body || {};
    if (!bookId) return fail('bookId required');
    if (!['Cover', 'Interior', 'ReadAlong', 'Release'].includes(stage)) return fail('invalid stage');
    const reviewer = user.email || user.id;

    const existing = await base44.asServiceRole.entities.ProductionStage.filter({ bookId, stage }, null, 50);
    let stg = existing && existing[0];
    // Release has no file upload, so its stage record is created on first approval.
    if (!stg && stage === 'Release') {
      stg = await base44.asServiceRole.entities.ProductionStage.create({
        bookId,
        stage: 'Release',
        status: 'Final QA passed',
      });
    }
    if (!stg) return fail('stage record not found; upload a file first', 404);

    // Advance to the next status in the flow (e.g. ReadAlong Synced → Playback tested).
    if (action === 'advance') {
      const flow = STATUS_FLOW[stage];
      const idx = flow.indexOf(stg.status);
      const next = idx >= 0 && idx < flow.length - 1 ? flow[idx + 1] : stg.status;
      if (next !== stg.status) {
        await base44.asServiceRole.entities.ProductionStage.update(stg.id, { status: next });
      }
      return Response.json({ stage, status: next });
    }

    // Approve / reject
    if (result === 'Pass') {
      await base44.asServiceRole.entities.QAApprovalLog.create({
        bookId,
        stage,
        reviewer,
        date: new Date().toISOString(),
        version: stg.file_version || '',
        result: 'Pass',
        notes: notes || '',
      });
      const terminal = TERMINAL_STATUS[stage];
      await base44.asServiceRole.entities.ProductionStage.update(stg.id, {
        status: terminal,
        approved_by: reviewer,
        approved_date: new Date().toISOString(),
      });
      return Response.json({ stage, status: terminal, result: 'Pass' });
    }

    // Fail / reject
    await base44.asServiceRole.entities.QAApprovalLog.create({
      bookId,
      stage,
      reviewer,
      date: new Date().toISOString(),
      version: stg.file_version || '',
      result: 'Fail',
      notes: notes || 'Reviewer rejected',
    });
    await base44.asServiceRole.entities.ProductionIssue.create({
      bookId,
      stage,
      severity: 'Major',
      location: stage,
      description: notes || 'Reviewer rejected stage',
      recommended_correction: 'Address the noted issue and re-upload / re-approve.',
      reviewer,
      status: 'Open',
    });
    const hadPreflight = !!(stg.preflight_results);
    const reset = rejectStatus(stage, hadPreflight);
    await base44.asServiceRole.entities.ProductionStage.update(stg.id, {
      status: reset,
      approved_by: null,
      approved_date: null,
    });
    return Response.json({ stage, status: reset, result: 'Fail' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}