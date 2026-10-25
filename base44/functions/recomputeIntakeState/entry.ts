import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { recomputeBookState } from '../../shared/intakeAutomations.ts';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';

// Entity-triggered recompute (rules 3 + 4). Invoked by the "Intake QA Issue
// Recompute" workflow on QA_Issues create/update/delete, and callable directly
// by admins. Idempotent: only updates the Books record.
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
    const state = await recomputeBookState(base44, book_id);
    if (!state) return Response.json({ error: 'book not found', book_id }, { status: 404 });
    return Response.json({ ok: true, ...state });
  } catch (error) {
    return internalError(error, "recomputeIntakeState");
  }
}