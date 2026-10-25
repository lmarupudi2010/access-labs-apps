import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import {
  REQUIRED_FILE_TYPES,
  recomputeBookState,
  findIntakeBook,
} from '../../shared/intakeAutomations.ts';

// Admin-only manual status update for a Books intake record. Enforces the
// approval-ready gate server-side (rule 5): status can only be set to
// "Approved" when all required file types exist in Files AND no open
// High-severity QA_Issues remain. Recomputes blocking_issues + approval_ready
// + missing_files from the live data (rules 3 + 4) so the dashboard never shows
// a stale approval state. Join key is the intake folder id (book_id).

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'admin only' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({})) || {};
    const { book_id, status } = body;
    if (!book_id || !status) {
      return Response.json({ error: 'book_id and status required' }, { status: 400 });
    }

    const book = await findIntakeBook(base44, book_id);
    if (!book) {
      return Response.json({ error: 'book not found', book_id }, { status: 404 });
    }

    // Recompute approval readiness from current Files + QA_Issues (rules 3 + 4).
    const state = await recomputeBookState(base44, book_id);

    if (status === 'Approved' && (!state.approval_ready || state.spine_recheck_needed)) {
      const missing = state.missing_files ? state.missing_files.split(', ').filter(Boolean) : [];
      return Response.json(
        {
          error: state.spine_recheck_needed
            ? 'Cannot approve: open Cover-spine recheck'
            : 'Cannot approve: not approval-ready',
          missing,
          open_high_issues: state.open_high_issues,
          version_match: state.version_match,
          readalong_ready: state.readalong_ready,
          spine_recheck_needed: state.spine_recheck_needed,
        },
        { status: 409 }
      );
    }

    await base44.asServiceRole.entities.Books.update(book.id, {
      status,
      approval_ready: state.approval_ready,
      blocking_issues: state.blocking_issues,
    });
    return Response.json({
      ok: true,
      book_id,
      status,
      approval_ready: state.approval_ready,
      blocking_issues: state.blocking_issues,
    });
  } catch (error) {
    return internalError(error, "setIntakeBookStatus");
  }
}