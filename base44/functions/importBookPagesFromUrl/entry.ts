import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { isSafeExternalUrl } from '../../shared/ssrfGuard.ts';

// Admin-only import of a book's reader pages from one public JSON file:
// [{ pageNumber, pageText }, ...]. The file is fetched once on the server and
// every page is written here, so the browser never makes a call per page.
// Existing pages for the book are replaced, the pages are stored in order as
// plain page text (no captions, no per-page art), and the book is marked ready
// so the reader opens it. Nothing else on the book record is touched.
const MAX_BYTES = 20 * 1024 * 1024;
const BATCH = 100;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId ? String(body.bookId) : '';
    const url = body.url ? String(body.url) : '';
    if (!bookId || !url) {
      return Response.json({ error: 'bookId and url are required' }, { status: 400 });
    }
    // Never let the server fetch an internal target (loopback, private range,
    // link-local, cloud metadata) on a caller-supplied URL.
    if (!/^https:\/\//i.test(url) || !isSafeExternalUrl(url)) {
      return Response.json({ error: 'url must be a public https address' }, { status: 400 });
    }

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });

    const res = await fetch(url, { signal: AbortSignal.timeout(90000) });
    if (!res.ok) {
      return Response.json({ error: `Source returned ${res.status}` }, { status: 502 });
    }
    const raw = await res.text();
    if (raw.length > MAX_BYTES) {
      return Response.json({ error: 'Source file is too large' }, { status: 413 });
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return Response.json({ error: 'Source is not valid JSON' }, { status: 422 });
    }
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.pages) ? parsed.pages : null;
    if (!list) return Response.json({ error: 'Source must be an array of pages' }, { status: 422 });

    // Keep one entry per page number, in reading order, with text only.
    const seen = new Set();
    const pages = [];
    for (const item of list) {
      const pageNumber = Number(item && item.pageNumber);
      const pageText = String((item && item.pageText) || '').trim();
      if (!Number.isInteger(pageNumber) || pageNumber < 1 || seen.has(pageNumber) || !pageText) continue;
      seen.add(pageNumber);
      pages.push({ pageNumber, pageText });
    }
    pages.sort((a, b) => a.pageNumber - b.pageNumber);
    if (pages.length === 0) {
      return Response.json({ error: 'No usable pages in the source' }, { status: 422 });
    }

    // Replace whatever the book had, so a re-run can never duplicate a page.
    const existing = await base44.asServiceRole.entities.BookPage.deleteMany({ bookId });

    const rows = pages.map((p) => ({
      bookId,
      pageNumber: p.pageNumber,
      pageText: p.pageText,
      isPublished: true,
    }));
    let created = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const made = await base44.asServiceRole.entities.BookPage.bulkCreate(batch);
      created += Array.isArray(made) ? made.length : batch.length;
    }

    const pageCount = pages.length;
    await base44.asServiceRole.entities.Book.update(bookId, {
      importStatus: 'ready',
      pageCount,
    });

    const verified = await base44.asServiceRole.entities.BookPage.count({ bookId, isPublished: true });
    console.log('page import', bookId, 'created', created, 'stored', verified, 'replaced', existing?.deleted ?? 0);

    return Response.json({
      bookId,
      created,
      storedPages: verified,
      firstPage: pages[0].pageNumber,
      lastPage: pages[pages.length - 1].pageNumber,
      replaced: existing?.deleted ?? 0,
      importStatus: 'ready',
    });
  } catch (error) {
    return internalError(error, 'importBookPagesFromUrl');
  }
}