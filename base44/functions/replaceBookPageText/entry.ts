import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { estimateTimings, ESTIMATED_TIMING_SOURCE } from '../../shared/timingEstimator.ts';
import { internalError } from '../../shared/internalError.ts';

// One-off in-place text refresh for one book's reader pages, from a public JSON
// file: [{ pageNumber, pageText }, ...].
//
// Each entry is matched to the BookPage that already exists for that book and
// page number, and only that page's text — plus the sentence and word timings
// derived from it — is written. Nothing is created, nothing is deleted, and
// narrationUrl, illustrationUrl, durationMs and every other field keep the value
// they already have. Pages the source does not mention are left alone, and a
// source page with no stored row is reported as missing rather than inserted.
const MAX_BYTES = 20 * 1024 * 1024;
const BATCH = 40;
// A page whose word timings would not fit the field keeps its new text and gets
// no timings, so one oversized page can never fail the write. The ceiling is the
// largest payload this column is known to accept (~16 KB); a longer one is
// rejected by the platform and takes every page in its batch down with it.
const MAX_TIMING_CHARS = 16358;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId ? String(body.bookId) : '';
    const url = body.pagesUrl ? String(body.pagesUrl) : '';
    if (!bookId || !url) {
      return Response.json({ error: 'bookId and pagesUrl are required' }, { status: 400 });
    }
    if (!/^https:\/\//i.test(url)) {
      return Response.json({ error: 'pagesUrl must be https' }, { status: 400 });
    }

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });

    const res = await fetch(url, { signal: AbortSignal.timeout(90000) });
    if (!res.ok) return Response.json({ error: `Source returned ${res.status}` }, { status: 502 });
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

    const byNumber = new Map();
    for (const item of list) {
      const pageNumber = Number(item && item.pageNumber);
      const pageText = String((item && item.pageText) ?? '').trim();
      if (!Number.isInteger(pageNumber) || pageNumber < 1 || !pageText) continue;
      byNumber.set(pageNumber, pageText);
    }
    if (byNumber.size === 0) {
      return Response.json({ error: 'No usable pages in the source' }, { status: 422 });
    }

    const found = await base44.asServiceRole.entities.BookPage.filter({ bookId }, 'pageNumber', 1000);
    const rows = Array.isArray(found) ? found : found.items || [];
    const storedByNumber = new Map(rows.map((row) => [Number(row.pageNumber), row]));

    const work = [];
    const missingPages = [];
    const timingFallbacks = [];
    for (const [pageNumber, pageText] of byNumber) {
      const page = storedByNumber.get(pageNumber);
      if (!page) {
        missingPages.push(pageNumber);
        continue;
      }
      const timings = estimateTimings(pageText, null);
      const fits = timings.wordTimings.length <= MAX_TIMING_CHARS;
      if (!fits) timingFallbacks.push(pageNumber);
      work.push({
        pageNumber,
        patch: {
          id: page.id,
          pageText,
          sentenceTimings: fits ? timings.sentenceTimings : null,
          wordTimings: fits ? timings.wordTimings : null,
          timingSource: fits ? ESTIMATED_TIMING_SOURCE : null,
        },
      });
    }

    let updated = 0;
    const errorDetails = [];
    for (let i = 0; i < work.length; i += BATCH) {
      const batch = work.slice(i, i + BATCH);
      try {
        await base44.asServiceRole.entities.BookPage.bulkUpdate(batch.map((item) => item.patch));
        updated += batch.length;
      } catch (error) {
        const message = String((error && error.message) || error);
        console.log('replaceBookPageText batch failed', bookId, i, message);
        batch.forEach((item) => errorDetails.push({ pageNumber: item.pageNumber, message }));
      }
    }

    const numbers = rows.map((row) => Number(row.pageNumber)).filter(Number.isFinite);
    console.log(
      'replaceBookPageText',
      bookId,
      'updated',
      updated,
      'missing',
      missingPages.length,
      'errors',
      errorDetails.length
    );

    return Response.json({
      bookId,
      updated,
      missing: missingPages.length,
      errors: errorDetails.length,
      pagesInBook: rows.length,
      sourcePages: byNumber.size,
      missingPages: missingPages.sort((a, b) => a - b).slice(0, 50),
      errorDetails: errorDetails.slice(0, 20),
      timingFallbacks: timingFallbacks.sort((a, b) => a - b),
      firstPage: numbers.length ? Math.min(...numbers) : null,
      lastPage: numbers.length ? Math.max(...numbers) : null,
    });
  } catch (error) {
    return internalError(error, 'replaceBookPageText');
  }
}