import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { TERMINAL_STATUS } from '../../shared/productionStages.ts';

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
    // Release has no file upload, so its stage record is created on first action.
    if (!stg && stage === 'Release') {
      stg = await base44.asServiceRole.entities.ProductionStage.create({
        bookId,
        stage: 'Release',
        status: 'Draft',
      });
    }
    if (!stg) return fail('stage record not found; upload a file first', 404);

    const versionForLog = stg.file_version || stg.secondary_file_version || '';

    // Submit for review (advance): move a pre-approval stage to "Under Review".
    if (action === 'submit' || action === 'advance') {
      if (stg.status === 'Draft' || stg.status === 'Uploaded' || stg.status === 'Needs Fixes') {
        await base44.asServiceRole.entities.ProductionStage.update(stg.id, { status: 'Under Review' });
        return Response.json({ stage, status: 'Under Review' });
      }
      return Response.json({ stage, status: stg.status });
    }

    // Approve: write a Pass log and move to the terminal "Approved" status.
    if (result === 'Pass') {
      await base44.asServiceRole.entities.QAApprovalLog.create({
        bookId,
        stage,
        reviewer,
        date: new Date().toISOString(),
        version: versionForLog,
        result: 'Pass',
        notes: notes || '',
      });
      const terminal = TERMINAL_STATUS[stage]; // "Approved"
      await base44.asServiceRole.entities.ProductionStage.update(stg.id, {
        status: terminal,
        approved_by: reviewer,
        approved_date: new Date().toISOString(),
      });
      return Response.json({ stage, status: terminal, result: 'Pass' });
    }

    // Reject: write a Fail log, open an issue, reset to "Needs Fixes".
    await base44.asServiceRole.entities.QAApprovalLog.create({
      bookId,
      stage,
      reviewer,
      date: new Date().toISOString(),
      version: versionForLog,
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
    await base44.asServiceRole.entities.ProductionStage.update(stg.id, {
      status: 'Needs Fixes',
      approved_by: null,
      approved_date: null,
    });
    return Response.json({ stage, status: 'Needs Fixes', result: 'Fail' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}