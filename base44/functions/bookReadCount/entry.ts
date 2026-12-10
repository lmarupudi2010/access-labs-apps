import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Public times-read figure for one book. Read events themselves are private to
// the reader who created them and to admins, so the public number is served as a
// server-side count: no records are ever returned to the browser.
export default async function (req) {
  try {
    const body = await req.json().catch(() => ({}));
    const bookId = typeof body.bookId === 'string' ? body.bookId.trim() : '';
    if (!bookId || bookId.length > 64) {
      return Response.json({ error: 'bookId is required' }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const total = await base44.asServiceRole.entities.BookReadEvent.count({
      bookId,
      eventType: 'read_open',
    });

    return Response.json({ count: Number.isFinite(total) && total > 0 ? total : 0 });
  } catch (error) {
    console.error('bookReadCount failed', error);
    return Response.json({ error: 'Could not read the count' }, { status: 500 });
  }
}