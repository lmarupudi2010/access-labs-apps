import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";

function fail(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}

// Validates and saves the production "title record" fields on a Book (the
// per-book production parent record): title, author, ISBN, trim size, page
// count, language, and version number. Admin-only. The reader, entitlement
// gates, and live publish flow are untouched.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return fail('admin only', 403);
    const body = await req.json().catch(() => ({}));
    const { bookId, title, author, isbn, trimSize, pageCount, language, versionNumber } = body || {};
    if (!bookId) return fail('bookId required');
    if (!title || !String(title).trim()) return fail('title is required');
    if (!versionNumber || !String(versionNumber).trim()) return fail('versionNumber is required');

    // ISBN is optional, but if provided it must be 10 or 13 digits (dashes/spaces allowed).
    if (isbn) {
      const isbnClean = String(isbn).replace(/[^0-9Xx]/g, '');
      if (isbnClean.length !== 10 && isbnClean.length !== 13) {
        return fail('ISBN must be 10 or 13 digits');
      }
    }

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
    if (!book) return fail('book not found', 404);

    const update = {
      title: String(title).trim(),
      author: author != null ? String(author).trim() : book.author,
      isbn: isbn != null ? String(isbn).trim() : book.isbn,
      trimSize: trimSize != null ? String(trimSize).trim() : book.trimSize,
      pageCount: typeof pageCount === 'number' ? pageCount : book.pageCount,
      language: language != null ? String(language).trim() : book.language,
      versionNumber: String(versionNumber).trim(),
    };
    const updated = await base44.asServiceRole.entities.Book.update(bookId, update);
    return Response.json({ book: updated });
  } catch (error) {
    return internalError(error, "saveProductionBook");
  }
}