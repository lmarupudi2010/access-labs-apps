import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { REQUIRED_FILE_TYPES } from '../../shared/intakeReview.ts';

// Admin-only manual status update for a Books intake record. Enforces the
// approval-ready gate server-side: status can only be set to "Approved" when
// all required file types exist in Files AND no open High-severity QA_Issues
// remain. Recomputes blocking_issues + approval_ready from the live data so
// the dashboard never shows a stale approval state.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'admin only' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({})) || {};
    const { booksId, status } = body;
    if (!booksId || !status) {
      return Response.json({ error: 'booksId and status required' }, { status: 400 });
    }

    // Recompute approval readiness from current Files + QA_Issues.
    const files = await base44.asServiceRole.entities.Files.filter({ book_id: booksId }, null, 50);
    const presentTypes = new Set((files || []).map((f) => f.file_type));
    const missing = REQUIRED_FILE_TYPES.filter((t) => !presentTypes.has(t));
    const blocking = await base44.asServiceRole.entities.QA_Issues.filter(
      { book_id: booksId, status: 'Open', severity: 'High' },
      null,
      500
    );
    const blockingCount = (blocking || []).length;
    const approvalReady = missing.length === 0 && blockingCount === 0;

    if (status === 'Approved' && !approvalReady) {
      return Response.json(
        {
          error: 'Cannot approve: not approval-ready',
          missing,
          blocking_issues: blockingCount,
        },
        { status: 409 }
      );
    }

    await base44.asServiceRole.entities.Books.update(booksId, {
      status,
      approval_ready: approvalReady,
      blocking_issues: blockingCount,
    });
    return Response.json({ ok: true, status, approval_ready: approvalReady, blocking_issues: blockingCount });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}