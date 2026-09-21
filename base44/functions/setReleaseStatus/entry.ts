import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { READY_STATUS } from '../../shared/productionStages.ts';

function fail(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}

// Hard server-side gate: a book can only move to "Ready to Publish" when every
// stage (Cover, Interior, ReadAlong, Release/Final QA) is at "Approved" AND has
// a Pass approval log. The reader, entitlement gates, and the live publish flow
// are untouched — this only sets the Release stage status.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return fail('admin only', 403);
    const body = await req.json().catch(() => ({}));
    const { bookId } = body || {};
    if (!bookId) return fail('bookId required');

    const required = ['Cover', 'Interior', 'ReadAlong', 'Release'];
    const missing = [];
    for (const stage of required) {
      const stages = await base44.asServiceRole.entities.ProductionStage.filter({ bookId, stage }, null, 10);
      const stg = stages && stages[0];
      if (!stg || stg.status !== 'Approved') {
        missing.push(`${stage} stage not at "Approved"`);
        continue;
      }
      const logs = await base44.asServiceRole.entities.QAApprovalLog.filter({ bookId, stage }, '-date', 50);
      if (!(logs || []).some((l) => l.result === 'Pass')) {
        missing.push(`${stage} has no Pass approval log`);
      }
    }

    if (missing.length) {
      return Response.json({ error: 'Not ready to publish', missing }, { status: 409 });
    }

    const rel = await base44.asServiceRole.entities.ProductionStage.filter({ bookId, stage: 'Release' }, null, 10);
    if (rel && rel[0]) {
      await base44.asServiceRole.entities.ProductionStage.update(rel[0].id, { status: READY_STATUS });
    } else {
      await base44.asServiceRole.entities.ProductionStage.create({
        bookId,
        stage: 'Release',
        status: READY_STATUS,
      });
    }
    return Response.json({ ready: true, status: READY_STATUS });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}