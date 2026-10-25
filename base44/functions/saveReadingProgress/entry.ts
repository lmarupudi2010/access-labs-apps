import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";

// Secure reading-progress writes. The userId ALWAYS comes from the
// authenticated request context — never from the payload — and a user may
// only ever write their own ReadingProgress row (RLS enforces this at the
// data layer; this function never accepts a userId field).

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    const pageNumber = Number(body.pageNumber);
    const status = body.status;

    if (!bookId || !Number.isFinite(pageNumber)) {
      return Response.json({ error: 'bookId and pageNumber required' }, { status: 400 });
    }
    if (status !== 'reading' && status !== 'completed') {
      return Response.json({ error: 'status must be "reading" or "completed"' }, { status: 400 });
    }

    // Validate the book exists (service role bypasses any read gating).
    let book;
    try {
      book = await base44.asServiceRole.entities.Book.get(bookId);
    } catch {
      /* not found */
    }
    if (!book) return Response.json({ error: 'book not found' }, { status: 404 });

    const now = new Date().toISOString();
    const existing = await base44.entities.ReadingProgress.filter({
      userId: user.id,
      bookId,
    });
    const row = Array.isArray(existing) && existing.length ? existing[0] : null;

    const highestPage = Math.max(row?.highestPage || 1, pageNumber);
    const completionPct =
      status === 'completed'
        ? 100
        : book.pageCount
        ? Math.min(100, Math.round((pageNumber / book.pageCount) * 100))
        : 0;
    const timeSpentMin =
      Number(body.timeSpentMin) > 0 ? Number(body.timeSpentMin) : 0;
    const totalReadingMin = (row?.totalReadingMin || 0) + timeSpentMin;

    const payload = {
      currentPage: pageNumber,
      highestPage,
      completionPct,
      lastReadAt: now,
      completedAt: status === 'completed' ? now : row?.completedAt || null,
      totalReadingMin,
    };

    if (row) {
      await base44.entities.ReadingProgress.update(row.id, payload);
    } else {
      await base44.entities.ReadingProgress.create({
        userId: user.id,
        bookId,
        startedAt: now,
        ...payload,
      });
    }

    return Response.json({ success: true, savedAt: now });
  } catch (error) {
    return internalError(error, "saveReadingProgress");
  }
}