import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { internalError } from "../../shared/internalError.ts";
import {
  generateBookHtml,
  chunkHtml,
} from '../../shared/bookPageHtml.ts';

// Generates professional, print-quality read-along HTML for a single book
// and saves it as BookPage chunks (pageNumber 0, -1, -2, ...) — the same
// storage format as importReaderHtml. Includes:
//   - Cover page (existing cover image preserved)
//   - Copyright page (larger text, ISBN, publisher, website, date)
//   - Author story page
//   - Story spreads (alternating image → text, themed backgrounds, borders,
//     circled page numbers font 14, larger 24px text)
//   - Back cover (barcode placeholder, website URL, author blurb)
//
// Admin-only. Existing per-page text records (pageNumber >= 1) are never
// touched — only chunk records (pageNumber <= 0) are replaced.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const bookId = body && body.bookId;
    if (!bookId || typeof bookId !== 'string') {
      return Response.json({ error: 'bookId is required' }, { status: 400 });
    }

    const book = await base44.asServiceRole.entities.Book.get(bookId);
    if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });

    // Load all published story pages (pageNumber >= 1).
    const allPages = await base44.asServiceRole.entities.BookPage.filter({ bookId });
    const storyPages = (allPages || [])
      .filter((p) => (p.pageNumber || 0) > 0)
      .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
      .map((p) => ({
        pageNumber: p.pageNumber,
        pageText: p.pageText || '',
        illustrationUrl: p.illustrationUrl || '',
      }));

    const publicationDate = book.publicationDate || new Date().toISOString().split('T')[0];

    // Generate the complete professional HTML.
    const html = generateBookHtml(book, storyPages, publicationDate);
    const chunks = chunkHtml(html);

    // Delete existing chunk records (pageNumber < 0) and pageNumber 0 for this book.
    const stale = await base44.asServiceRole.entities.BookPage.filter(
      { bookId, pageNumber: { $lte: 0 } }
    );
    if (stale && stale.length > 0) {
      await base44.asServiceRole.entities.BookPage.deleteMany(
        { bookId, pageNumber: { $lte: 0 } }
      );
    }

    // Upsert chunk 0 -> pageNumber 0.
    const existing0 = await base44.asServiceRole.entities.BookPage.filter(
      { bookId, pageNumber: 0 }, null, 1
    );
    if (existing0 && existing0.length > 0) {
      await base44.asServiceRole.entities.BookPage.update(existing0[0].id, {
        readerHtml: chunks[0], isPublished: true,
      });
    } else {
      await base44.asServiceRole.entities.BookPage.create({
        bookId, pageNumber: 0, readerHtml: chunks[0], isPublished: true,
      });
    }

    // Additional chunks -> pageNumber -1, -2, ...
    for (let i = 1; i < chunks.length; i++) {
      await base44.asServiceRole.entities.BookPage.create({
        bookId, pageNumber: -i, readerHtml: chunks[i], isPublished: true,
      });
    }

    // Ensure the book has a publication date.
    if (!book.publicationDate) {
      await base44.asServiceRole.entities.Book.update(bookId, {
        publicationDate,
      });
    }

    return Response.json({
      success: true,
      bookId,
      title: book.title,
      publicationDate,
      storyPageCount: storyPages.length,
      chunkCount: chunks.length,
      htmlLength: html.length,
    });
  } catch (error) {
    return internalError(error, "generateBookPublishHtml");
  }
}