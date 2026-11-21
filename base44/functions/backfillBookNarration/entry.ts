import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { DEFAULT_VOICE, stripHtml, estimateTimings, synthesize } from '../../shared/narrationSpeech.ts';
import { internalError } from '../../shared/internalError.ts';

// Admin-only narration backfill for one book: records every page that has no
// narration yet, in the book's default voice, so a reader on a device with no
// voice for that language still hears every page. Pages are recorded a few at a
// time and the run stops before the request limit; call it again until
// `remaining` is 0. A page that already has a recording is never touched.
const BATCH = 5;
const DEADLINE_MS = 240000;
const MAX_CHARS = 3000;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId ? String(body.bookId) : '';
    if (!bookId) {
      return Response.json({ error: 'bookId is required' }, { status: 400 });
    }

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!book) {
      return Response.json({ error: 'Not found' }, { status: 404 });
    }
    const language = String(book.language || 'en').toLowerCase().slice(0, 2) || 'en';

    const found = await base44.asServiceRole.entities.BookPage.filter({ bookId }, 'pageNumber', 500);
    const pages = Array.isArray(found) ? found : found.items || [];
    const pending = pages.filter((p) => !p.narrationUrl && stripHtml(p.pageText).trim());

    const started = Date.now();
    const failed = [];
    let done = 0;
    let index = 0;

    while (index < pending.length && Date.now() - started < DEADLINE_MS) {
      const round = pending.slice(index, index + BATCH);
      index += round.length;
      const results = await Promise.allSettled(
        round.map(async (page) => {
          const text = stripHtml(page.pageText).slice(0, MAX_CHARS);
          const spoken = await synthesize(base44, {
            text,
            voiceName: DEFAULT_VOICE,
            language,
            bookId,
            pageNumber: page.pageNumber,
          });
          const timings = estimateTimings(text, spoken.durationMs);
          await base44.asServiceRole.entities.BookPage.update(page.id, {
            narrationUrl: spoken.url,
            durationMs: spoken.durationMs,
            sentenceTimings: JSON.stringify(timings.sentenceTimings),
            wordTimings: JSON.stringify(timings.wordTimings),
            timingSource: 'estimated_proportional',
          });
          return page.pageNumber;
        })
      );
      results.forEach((result, i) => {
        if (result.status === 'fulfilled') {
          done += 1;
        } else {
          const pageNumber = round[i] && round[i].pageNumber;
          console.log('backfill page failed', pageNumber, result.reason && result.reason.message);
          failed.push(pageNumber);
        }
      });
    }

    const remaining = pending.length - index + failed.length;
    console.log('narration backfill', bookId, language, 'done', done, 'failed', failed.length, 'remaining', remaining);
    return Response.json({
      language,
      done,
      failed,
      remaining,
      totalPages: pages.length,
      pendingAtStart: pending.length,
    });
  } catch (error) {
    return internalError(error, 'backfillBookNarration');
  }
}