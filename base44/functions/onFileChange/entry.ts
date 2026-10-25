import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import {
  syncVersionMismatchIssues,
  recomputeBookState,
} from '../../shared/intakeAutomations.ts';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';

// Entity-triggered handler for Files create/update/delete (rules 2 + 3 + 4).
// Invoked by the "Intake File Change Sync" workflow. Reconciles
// Version-mismatch QA_Issues against the Books version fields, then recomputes
// the book's blocking_issues / approval_ready / missing_files. Idempotent.
// Authorization: an authenticated admin identity is required (shared/functionAuth.ts).

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await isPlatformAuthorized(req, base44))) {
      return Response.json({ error: 'unauthorized' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({})) || {};
    const { book_id } = body;
    if (!book_id) return Response.json({ error: 'book_id required' }, { status: 400 });
    const sync = await syncVersionMismatchIssues(base44, book_id);
    const state = await recomputeBookState(base44, book_id);
    if (!state) return Response.json({ error: 'book not found', book_id, sync }, { status: 404 });
    return Response.json({ ok: true, ...state, sync });
  } catch (error) {
    return internalError(error, "onFileChange");
  }
}