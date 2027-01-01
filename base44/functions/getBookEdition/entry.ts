import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { isColoringAccessBook } from '../../shared/coloringAccess.js';

// The book's own Read for Me edition, as its HTML, for the reader.
//
// The edition file sits on storage that does not allow a browser to read it
// directly (no CORS on the intake bucket, and the paid titles hide the address
// from ordinary reads), so the reader asks here instead: the file is fetched on
// the server and handed back only to a caller whose access to this book has been
// confirmed — a purchase, a membership, a free-week pass or an admin. Nothing is
// returned to anyone else, and the stored address is never exposed.
const MAX_EDITION_BYTES = 32 * 1024 * 1024;

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const bookId = typeof body?.bookId === 'string' ? body.bookId : '';
    const edition = body?.edition === 'myself' ? 'myself' : 'read';
    if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });

    const access = await checkBookAccess(base44, user, bookId, { readCap: 'opened' }).catch(() => null);
    if (!access || access.hasAccess !== true) {
      return Response.json({ error: 'locked' }, { status: 403 });
    }

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
    if (!book) return Response.json({ error: 'not_found' }, { status: 404 });
    if (isColoringAccessBook(book)) {
      return Response.json({ error: 'no_edition' }, { status: 404 });
    }
    const url = String(
      edition === 'myself' ? book.readToMyselfUrl || book.readAlongUrl : book.readAlongUrl
    ).trim();
    if (!/^https?:\/\//i.test(url)) {
      return Response.json({ error: 'no_edition' }, { status: 404 });
    }

    const res = await fetch(url, { signal: AbortSignal.timeout(60000) }).catch(() => null);
    if (!res || !res.ok) {
      console.error('getBookEdition: edition could not be fetched', { bookId, status: res?.status });
      return Response.json({ error: 'unavailable' }, { status: 502 });
    }
    const html = await res.text();
    if (!html || html.length > MAX_EDITION_BYTES) {
      console.error('getBookEdition: edition is empty or too large', { bookId, length: html?.length });
      return Response.json({ error: 'unavailable' }, { status: 502 });
    }
    return Response.json({ html });
  } catch (error) {
    return internalError(error, 'getBookEdition');
  }
}