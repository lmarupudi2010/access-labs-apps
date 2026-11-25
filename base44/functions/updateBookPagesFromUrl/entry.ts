import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { estimateTimings, ESTIMATED_TIMING_SOURCE } from '../../shared/timingEstimator.ts';
import { internalError } from '../../shared/internalError.ts';
import { isSafeExternalUrl } from '../../shared/ssrfGuard.ts';

// Admin-only in-place text update for a book's reader pages from one public JSON
// file: [{ pageNumber, pageText }, ...]. Pages are matched by pageNumber and
// only their text (and the timings derived from it) is written — nothing is
// created, deleted, renumbered, or has its illustration fields touched. Timings
// are recomputed for every updated page so Read for Me follows the new words.
const MAX_BYTES = 20 * 1024 * 1024;
const BATCH = 40;
// A page whose word timings would not fit the field (an index page of a few
// thousand words) is written without them: Read for Me still reads and
// highlights that page from the device's own voice.
const MAX_TIMING_CHARS = 24000;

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
      const pageText = String((item && item.pageText) || '').trim();
      if (!Number.isInteger(pageNumber) || pageNumber < 1 || !pageText) continue;
      byNumber.set(pageNumber, pageText);
    }
    if (byNumber.size === 0) {
      return Response.json({ error: 'No usable pages in the source' }, { status: 422 });
    }

    const found = await base44.asServiceRole.entities.BookPage.filter({ bookId }, 'pageNumber', 1000);
    const rows = Array.isArray(found) ? found : found.items || [];

    const updates = [];
    const missingInSource = [];
    const clearedNarration = [];
    const timingsSkipped = [];
    for (const page of rows) {
      const text = byNumber.get(page.pageNumber);
      if (!text) {
        missingInSource.push(page.pageNumber);
        continue;
      }
      // Timings are derived from the new text, so highlighting follows the new
      // words. A recording made for the old text is dropped rather than left to
      // play over words it no longer matches.
      const timings = estimateTimings(text, null);
      const fits = timings.wordTimings.length <= MAX_TIMING_CHARS;
      if (!fits) timingsSkipped.push(page.pageNumber);
      const patch = {
        id: page.id,
        pageText: text,
        ...(fits
          ? {
              sentenceTimings: timings.sentenceTimings,
              wordTimings: timings.wordTimings,
              timingSource: ESTIMATED_TIMING_SOURCE,
            }
          : { sentenceTimings: null, wordTimings: null, timingSource: null }),
      };
      if (page.narrationUrl) {
        patch.narrationUrl = null;
        patch.durationMs = null;
        clearedNarration.push(page.pageNumber);
      }
      updates.push(patch);
    }

    let updated = 0;
    for (let i = 0; i < updates.length; i += BATCH) {
      const batch = updates.slice(i, i + BATCH);
      await base44.asServiceRole.entities.BookPage.bulkUpdate(batch);
      updated += batch.length;
    }

    const numbers = rows.map((p) => p.pageNumber).sort((a, b) => a - b);
    console.log('page text update', bookId, 'updated', updated, 'missingInSource', missingInSource.length);

    return Response.json({
      bookId,
      pagesInBook: rows.length,
      sourcePages: byNumber.size,
      updated,
      timingsRegenerated: updated,
      timingSource: ESTIMATED_TIMING_SOURCE,
      narrationCleared: clearedNarration.length,
      missingInSource: missingInSource.slice(0, 20),
      firstPage: numbers[0] ?? null,
      lastPage: numbers[numbers.length - 1] ?? null,
    });
  } catch (error) {
    return internalError(error, 'updateBookPagesFromUrl');
  }
}