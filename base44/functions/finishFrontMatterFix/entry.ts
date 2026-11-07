// finishFrontMatterFix: two narrow text repairs in BookPage.pageText.
// Standalone: does not touch fixWatermarkText, cleanBookPageOcrJunk or ingestStoryPages.
// Admin-only, no apply key, no env var, no confirm flag.
//
// FIX 1 — dangling cross-sell. Colour books end their final "More Coloring Books" page
// with "... Find them all at <title> created by ...", meaningless since the URL was
// stripped. Everything from "Find them all at" (case-insensitive) to the end of the page
// text is cut, and "All available from Access Labs Apps." is written inside that same
// final paragraph with the closing tags kept balanced. Every other word is untouched.
//
// FIX 2 — answer digits leaking into worksheet pages, for ONE book (id below) only.
// A trailing run of two or more space-separated 1-2 digit numbers sitting after a sentence
// full stop is stripped. Numbers inside a sentence, and numbers belonging to an earlier
// instruction, stay. A long 1,2,3… run starting at 1 is the page's own number line, not a
// leaked answer key, so that one row is left intact.
//
// SCANNING — read each requested book directly with BookPage.filter({ bookId }).
// No pagination: each book has a small set of pages. The fallback covers the 16
// coloring books, and perBook reports actual pages read and successfully changed.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const DEFAULT_BOOK_IDS = [
  '6aea8d6e2855bd2cb3b11e7c',
  '6aea8d6e2855bd2cb3b11e76',
  '6aea8d6e2855bd2cb3b11e77',
  '6aea8d6e2855bd2cb3b11e7b',
  '6aea8d6e2855bd2cb3b11e7a',
  '6aea8d6e2855bd2cb3b11e79',
  '6aea8d6e2855bd2cb3b11e75',
  '6aea8d6e2855bd2cb3b11e78',
  '6aea01f7ecb7a6ef58319527',
  '6aea01eeecb7a6ef58319519',
  '6aea01eeecb7a6ef58319517',
  '6aea01eaecb7a6ef58319510',
  '6aea01eaecb7a6ef5831950e',
  '6aea01e4ecb7a6ef583194fd',
  '6aea01e4ecb7a6ef583194fb',
  '6aea01dbecb7a6ef583194e3',
];
const WRITE_BATCH = 40;
const PAUSE_MS = 1500;

const COUNTING_BOOK_ID = '6aea01eaecb7a6ef5831950e';
const CROSS_SELL_PHRASE = 'find them all at';
const REPLACEMENT_SENTENCE = 'All available from Access Labs Apps.';
const SAMPLE_TEXT_LIMIT = 1200;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function clip(text: string): string {
  return text.length > SAMPLE_TEXT_LIMIT ? `${text.slice(0, SAMPLE_TEXT_LIMIT)}…` : text;
}

function tail(text: string, n = 200): string {
  const s = typeof text === 'string' ? text : '';
  return s.length <= n ? s : s.slice(s.length - n);
}

// Closing tags at the very end of the rich text, kept aside so the edit never breaks
// the paragraph wrapper.
function splitTrailingTags(text: string): { body: string; tail: string } {
  const match = text.match(/((?:\s*<\/[a-zA-Z][^>]*>)+\s*)$/);
  if (!match) return { body: text, tail: '' };
  return { body: text.slice(0, text.length - match[1].length), tail: match[1] };
}

// FIX 1
function fixCrossSell(text: string): string | null {
  if (text.toLowerCase().indexOf(CROSS_SELL_PHRASE) === -1) return null;

  const { body, tail: closeTags } = splitTrailingTags(text);
  const cut = body.toLowerCase().indexOf(CROSS_SELL_PHRASE);
  if (cut === -1) return null;

  let kept = body.slice(0, cut);
  kept = kept.replace(/<[^<>]*$/, ''); // an opening tag left half-written by the cut
  kept = kept.replace(/[\s\u00a0]+$/, '');
  if (!kept) return null;

  const fixed = `${kept} ${REPLACEMENT_SENTENCE}${closeTags}`;
  return fixed === text ? null : fixed;
}

// FIX 2
function fixAnswerRun(text: string): string | null {
  const { body, tail: closeTags } = splitTrailingTags(text);
  const match = body.match(/(\d{1,2}(?:\s+\d{1,2})+)\s*$/);
  if (!match) return null;

  const run = match[1].split(/\s+/).map(Number);
  if (run.length < 2) return null;

  const prefix = body.slice(0, match.index).replace(/[\s\u00a0]+$/, '');
  if (!/[.!?]$/.test(prefix)) return null; // must follow a finished sentence

  // A long ascending run starting at 1 is the page's counting line, not leaked answers.
  let numberLine = run[0] === 1 && run.length >= 5;
  if (numberLine) {
    for (let i = 1; i < run.length; i++) {
      if (run[i] !== run[i - 1] + 1) {
        numberLine = false;
        break;
      }
    }
  }
  if (numberLine) return null;

  const fixed = `${prefix}${closeTags}`;
  return fixed === text ? null : fixed;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const payload = await req.json().catch(() => ({}));
    const bookIds = Array.from(new Set(
      Array.isArray(payload?.bookIds) && payload.bookIds.length ? payload.bookIds : DEFAULT_BOOK_IDS
    ));
    const perBook = bookIds.map((bookId) => ({ bookId, pagesScanned: 0, changed: [] }));
    const errors = [];
    const pending = [];
    const samples = [];
    let scanned = 0;
    let booksProcessed = 0;
    let fix1Changed = 0;
    let fix2Changed = 0;
    let fix1Samples = 0;
    let fix2Samples = 0;

    const collect = (rows: any[]) => {
      for (const rec of rows) {
        scanned++;
        const text = typeof rec.pageText === 'string' ? rec.pageText : '';

        let next = text;
        let touchedFix1 = false;
        let touchedFix2 = false;

        const after1 = fixCrossSell(next);
        if (after1 !== null) {
          next = after1;
          touchedFix1 = true;
        }

        if (rec.bookId === COUNTING_BOOK_ID) {
          const after2 = fixAnswerRun(next);
          if (after2 !== null) {
            next = after2;
            touchedFix2 = true;
          }
        }

        if (!touchedFix1 && !touchedFix2) continue;

        if (touchedFix1) {
          fix1Changed++;
          if (fix1Samples < 2) {
            fix1Samples++;
            samples.push({
              fix: 'fix1',
              bookId: rec.bookId,
              pageNumber: rec.pageNumber,
              before: clip(text),
              after: clip(next),
            });
          }
        }
        if (touchedFix2) {
          fix2Changed++;
          if (fix2Samples < 2) {
            fix2Samples++;
            samples.push({
              fix: 'fix2',
              bookId: rec.bookId,
              pageNumber: rec.pageNumber,
              before: clip(text),
              after: clip(next),
            });
          }
        }

        pending.push({ id: rec.id, bookId: rec.bookId, pageNumber: rec.pageNumber, pageText: next });
      }
    };

    // 1. One unpaginated filter per book, with at most six independent reads at once.
    for (let i = 0; i < perBook.length; i += 6) {
      const books = perBook.slice(i, i + 6);
      const results = await Promise.allSettled(books.map(async (book) => {
        const rows = await base44.asServiceRole.entities.BookPage.filter({ bookId: book.bookId });
        book.pagesScanned = rows.length;
        collect(rows);
        booksProcessed++;
      }));
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          errors.push({ bookId: books[index].bookId, message: result.reason?.message || String(result.reason) });
        }
      });
    }

    // 2. Write back in batches with a pause between them.
    const written = [];

    for (let i = 0; i < pending.length; i += WRITE_BATCH) {
      const batch = pending.slice(i, i + WRITE_BATCH);
      try {
        await base44.asServiceRole.entities.BookPage.bulkUpdate(
          batch.map((p) => ({ id: p.id, pageText: p.pageText }))
        );
        for (const p of batch) written.push({ bookId: p.bookId, pageNumber: p.pageNumber });
      } catch (batchError) {
        errors.push({ message: `batch ${Math.floor(i / WRITE_BATCH) + 1}: ${batchError.message}` });
        for (const p of batch) {
          try {
            await base44.asServiceRole.entities.BookPage.update(p.id, { pageText: p.pageText });
            written.push({ bookId: p.bookId, pageNumber: p.pageNumber });
          } catch (recordError) {
            errors.push({ id: p.id, pageNumber: p.pageNumber, message: recordError.message });
          }
        }
      }

      if (i + WRITE_BATCH < pending.length) await sleep(PAUSE_MS);
    }

    // 3. Include every requested book, even when none of its pages needed changes.
    const statsByBook = new Map(perBook.map((book) => [book.bookId, book]));
    for (const page of written) {
      statsByBook.get(page.bookId)?.changed.push(page.pageNumber);
    }
    for (const book of perBook) book.changed.sort((a, b) => a - b);

    return Response.json({
      scanned,
      booksProcessed,
      fix1Changed,
      fix2Changed,
      perBook,
      samples,
      errors,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}