import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";

// Returns ONLY the current authenticated user's ReadingProgress row for a
// book. Guests get 403. RLS scopes reads to the owner at the data layer.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });

    const rows = await base44.entities.ReadingProgress.filter({
      userId: user.id,
      bookId,
    });
    const progress = Array.isArray(rows) && rows.length ? rows[0] : null;
    return Response.json({ progress });
  } catch (error) {
    return internalError(error, "getReadingProgress");
  }
}