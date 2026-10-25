import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { ingestPackage } from '../../shared/bookIngest.ts';

// Admin-only: ingest one Drive book package into the production tracker.
// Downloads the package's production files, stores them, resolves/creates the
// Book, archives prior approved stages, and creates fresh stage records +
// issues. Thin admin-gated wrapper around the shared ingestion core.

function fail(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return fail('admin only', 403);
    const body = await req.json().catch(() => ({}));
    const { bookId, titleId, folders } = body || {};
    if (!titleId) return fail('titleId required');
    if (!folders || typeof folders !== 'object') return fail('folders map required');

    const result = await ingestPackage(base44, {
      bookId: bookId || null,
      titleId,
      folders,
      reviewer: user.email || user.id,
    });
    return Response.json(result);
  } catch (error) {
    return internalError(error, "ingestBookPackage");
  }
}