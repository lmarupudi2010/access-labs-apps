import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// The public "Story Reads" number for one book.
//
// A reading record belongs to the reader who made it, so no visitor may list
// one. The book page still needs the total, so it is counted here with the
// service role and only the number leaves the server: no reading record, no
// book-open history, no reader or account id.
export default async function (req) {
  try {
    const body = await req.json().catch(() => ({}));
    const bookId = typeof body?.bookId === 'string' ? body.bookId.trim() : '';
    if (!bookId || bookId.length > 64) {
      return Response.json({ error: 'bookId is required' }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const total = await base44.asServiceRole.entities.BookReadEvent.count({
      bookId,
      eventType: 'read_open',
    });
    const count = Number.isFinite(total) && total > 0 ? total : 0;
    return Response.json({ count });
  } catch (error) {
    console.error('bookReadCount failed', error?.message);
    return Response.json({ error: 'Could not read the count' }, { status: 500 });
  }
}