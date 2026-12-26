import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { coloringScanDestination } from '../../shared/coloringScanDestination.js';

// Counts one scan of a printed coloring QR code and says where to send the
// visitor. The QR now points at this site (so the scan can be counted) and this
// function forwards to that coloring book page on Access Labs.
//
// Deliberately public: a reader scanning a page has no account. Only the
// destination of a published book is ever returned, and nothing about the
// caller is stored beyond the time and page of the scan.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const slug = String(body?.slug || '').trim();
    const page = Number(body?.page || 1);

    if (!slug || slug.length > 200) {
      return Response.json({ error: 'slug is required' }, { status: 400 });
    }
    if (!Number.isInteger(page) || page < 1 || page > 200) {
      return Response.json({ error: 'page must be a page number' }, { status: 400 });
    }

    const { items } = await base44.asServiceRole.entities.Book.filter(
      { slug },
      { limit: 1 }
    );
    const book = items && items[0];
    if (!book) return Response.json({ error: 'Not found' }, { status: 404 });
    if (book.isPublished === false || book.status === 'draft') {
      return Response.json({ error: 'Not found' }, { status: 404 });
    }

    const destination = coloringScanDestination(book, page);

    // The count is best effort: a scan must always still reach its page.
    try {
      await base44.asServiceRole.entities.ColoringScan.create({
        bookId: book.id,
        bookTitle: book.title || '',
        slug: book.slug || '',
        page_number: page,
        destination,
        scanned_at: new Date().toISOString(),
        referrer: String(req.headers.get('referer') || '').slice(0, 300),
      });
    } catch (logError) {
      console.error('coloring scan not recorded', logError?.message);
    }

    return Response.json({ destination, title: book.title || '' });
  } catch (error) {
    console.error('recordColoringScan failed', error?.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}