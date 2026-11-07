// finishFrontMatterFix: two narrow text repairs in BookPage.pageText.
// Standalone: does not touch fixWatermarkText, cleanBookPageOcrJunk or ingestStoryPages,
// and nothing else on the site. Admin-only, no apply key, no env var, no confirm flag.
//
// FIX 1 — dangling cross-sell. On the final "More Coloring Books" page the text still
// ends "... Find them all at <title> created by ...", left meaningless when the URL was
// stripped. Everything from "Find them all at" to the end of the page text is deleted and
// the sentence "All available from Access Labs Apps." is placed inside that same final
// paragraph. Every other word is left exactly as it was.
//
// FIX 2 — answer digits leaking into worksheet pages of "My 1-2-3 Counting Coloring Book"
// (bookId below, that book only). A trailing run of two or more standalone 1-2 digit
// numbers, sitting after a sentence that ends in a full stop, is deleted. Numbers inside a
// sentence, and any number that belongs to an instruction earlier on the page, stay. One
// deliberate exception: a strictly ascending 1,2,3… count row (the "point to each number"
// number line) is teaching content, not leaked answers, so it is left alone.
//
// pageText is rich text, so the trailing closing tags are carried over untouched and the
// edits happen inside the paragraph, never on the markup.
//
// Paging note: this API ignores `skip` (it returns the first page again), so the scan pages
// with the next_cursor until has_more is false — same full coverage, no fixed cap.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const PAGE_SIZE = 300;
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

// Split the closing tags at the very end of the rich text from the body, so the edit
// never breaks the paragraph wrapper.
function splitTrailingTags(text: string): { body: string; tail: string } {
  const match = text.match(/((?:\s*<\/[a-zA-Z][^>]*>)+\s*)$/);
  if (!match) return { body: text, tail: '' };
  return { body: text.slice(0, text.length - match[1].length), tail: match[1] };
}

// FIX 1
function fixCrossSell(text: string): string | null {
  const lower = text.toLowerCase();
  if (lower.indexOf(CROSS_SELL_PHRASE) === -1) return null;

  const { body, tail } = splitTrailingTags(text);
  const cut = body.toLowerCase().indexOf(CROSS_SELL_PHRASE);
  if (cut === -1) return null;

  let kept = body.slice(0, cut);
  kept = kept.replace(/<[^<>]*$/, ''); // an opening tag left half-written by the cut
  kept = kept.replace(/[\s\u00a0]+$/, '');
  if (!kept) return null;

  const fixed = `${kept} ${REPLACEMENT_SENTENCE}${tail}`;
  return fixed === text ? null : fixed;
}

// FIX 2
function fixAnswerRun(text: string): string | null {
  const { body, tail } = splitTrailingTags(text);
  const match = body.match(/(\d{1,2}(?:\s+\d{1,2})+)\s*$/);
  if (!match) return null;

  const run = match[1].split(/\s+/).map(Number);
  if (run.length < 2) return null;

  const prefix = body.slice(0, match.index).replace(/[\s\u00a0]+$/, '');
  if (!/[.!?]$/.test(prefix)) return null; // must follow a finished sentence

  // A long 1,2,3… run starting at 1 is the page's own number line ("point to each
  // number"), not a leaked answer key, so it stays. Any other run is removed.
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

  const fixed = `${prefix}${tail}`;
  return fixed === text ? null : fixed;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const errors = [];
    const pending = [];
    const samples = [];
    let scanned = 0;
    let fix1Changed = 0;
    let fix2Changed = 0;
    let fix1Samples = 0;
    let fix2Samples = 0;

    // 1. Every BookPage, paged to the end.
    let cursor;
    let paging = true;
    let guard = 0;

    while (paging && guard < 1000) {
      guard++;
      const page = await base44.asServiceRole.entities.BookPage.filter(
        {},
        { limit: PAGE_SIZE, sort: 'created_date', cursor }
      );
      const items = page?.items || [];
      if (!items.length) break;

      for (const rec of items) {
        scanned++;
        const original = typeof rec.pageText === 'string' ? rec.pageText : '';
        if (!original) continue;

        let next = original;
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

        if (touchedFix1) fix1Changed++;
        if (touchedFix2) fix2Changed++;

        if (touchedFix1 && fix1Samples < 2) {
          fix1Samples++;
          samples.push({
            fix: 'fix1',
            bookId: rec.bookId,
            pageNumber: rec.pageNumber,
            before: clip(original),
            after: clip(next),
          });
        }
        if (touchedFix2 && fix2Samples < 2) {
          fix2Samples++;
          samples.push({
            fix: 'fix2',
            bookId: rec.bookId,
            pageNumber: rec.pageNumber,
            before: clip(original),
            after: clip(next),
          });
        }

        pending.push({
          id: rec.id,
          bookId: rec.bookId,
          pageNumber: rec.pageNumber,
          pageText: next,
        });
      }

      if (!page.has_more || !page.next_cursor) {
        paging = false;
      } else {
        cursor = page.next_cursor;
      }
    }

    // 2. Write back in small batches with a pause between them.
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

    // 3. Group the changed pages by book, with titles.
    const bookIds = Array.from(new Set(written.map((w) => w.bookId).filter(Boolean)));
    const titles = new Map();

    for (let i = 0; i < bookIds.length; i += 200) {
      const chunk = bookIds.slice(i, i + 200);
      try {
        const res = await base44.asServiceRole.entities.Book.filter({ id: { $in: chunk } }, { limit: 200 });
        for (const book of res?.items || []) titles.set(book.id, book.title || '');
      } catch (lookupError) {
        errors.push({ message: `book titles: ${lookupError.message}` });
      }
    }

    const grouped = new Map();
    for (const w of written) {
      const key = w.bookId || '';
      if (!grouped.has(key)) grouped.set(key, []);
      if (typeof w.pageNumber === 'number') grouped.get(key).push(w.pageNumber);
    }

    const changedBooks = Array.from(grouped.entries()).map(([bookId, pages]) => ({
      bookId,
      title: titles.get(bookId) || '',
      pages: pages.sort((a, b) => a - b),
    }));

    return Response.json({
      scanned,
      fix1Changed,
      fix2Changed,
      changedBooks,
      samples,
      errors,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}