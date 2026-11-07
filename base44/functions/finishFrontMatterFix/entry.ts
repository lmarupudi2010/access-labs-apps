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
// PAGING — records are read with BookPage.list('-created_date', 500, skip), adding 500 to
// skip until a page returns fewer than 500 rows, with no fixed cap. This API version
// silently ignores `skip` and hands back the same first page, which would loop forever, so
// a page that yields no unseen row switches the scan to cursor paging to reach the rest.
// `debug.totalScanned` proves the whole table was covered.
//
// DIAGNOSTICS — `debug` reports how many rows were read, how many pageText values contain
// the phrase, the first three matching tails, the first three scanned tails, and a
// self-check that runs both fixers over the two reference strings, so a zero result can be
// read at a glance.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const PAGE_SIZE = 500;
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

    const errors = [];
    const pending = [];
    const samples = [];
    const seen = new Set();
    const firstThreeMatches = [];
    const firstThreeScanTails = [];

    let fix1Changed = 0;
    let fix2Changed = 0;
    let pagesContainingFindPhrase = 0;
    let fix1Samples = 0;
    let fix2Samples = 0;

    const collect = (rows: any[]) => {
      for (const rec of rows) {
        if (seen.has(rec.id)) continue;
        seen.add(rec.id);

        const text = typeof rec.pageText === 'string' ? rec.pageText : '';
        if (firstThreeScanTails.length < 3) firstThreeScanTails.push(tail(text));

        if (text.toLowerCase().indexOf(CROSS_SELL_PHRASE) !== -1) {
          pagesContainingFindPhrase++;
          if (firstThreeMatches.length < 3) {
            firstThreeMatches.push({ bookId: rec.bookId, pageNumber: rec.pageNumber, tail: tail(text) });
          }
        }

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

    // 1. Read every BookPage: skip paging, continuing on a cursor if the API ignores skip.
    let skip = 0;
    let useCursor = false;
    let cursor;
    let paging = true;

    while (paging) {
      if (!useCursor) {
        const page = await base44.asServiceRole.entities.BookPage.list('-created_date', PAGE_SIZE, skip);
        // The positional form hands back a plain array of records, not { items }.
        const rows = Array.isArray(page) ? page : page?.items || [];
        if (!rows.length) break;

        const unseen = rows.filter((r) => !seen.has(r.id));
        if (!unseen.length) {
          useCursor = true;
          cursor = undefined;
          continue;
        }

        collect(rows);
        skip += PAGE_SIZE;
        if (rows.length < PAGE_SIZE) paging = false;
      } else {
        const page = await base44.asServiceRole.entities.BookPage.list({
          sort: '-created_date',
          limit: PAGE_SIZE,
          cursor,
        });
        const rows = Array.isArray(page) ? page : page?.items || [];
        if (!rows.length) break;
        collect(rows);
        if (Array.isArray(page) || !page.has_more || !page.next_cursor) paging = false;
        else cursor = page.next_cursor;
      }
    }

    // 1b. Coverage sweep. Ordering by created_date can drop a row that shares a timestamp
    // with the page boundary above, so walk once more by id and pick up anything unseen.
    let sweepCursor;
    let sweeping = true;

    while (sweeping) {
      const page = await base44.asServiceRole.entities.BookPage.list({
        sort: 'id',
        limit: PAGE_SIZE,
        cursor: sweepCursor,
      });
      const rows = Array.isArray(page) ? page : page?.items || [];
      if (!rows.length) break;
      collect(rows);
      if (Array.isArray(page) || !page.has_more || !page.next_cursor) sweeping = false;
      else sweepCursor = page.next_cursor;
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

    // Proof that the matchers work, independent of what is currently stored.
    const selfCheckInputs = [
      '<p>More Coloring Books Mazes and Dot-to-Dots Activity Book 24 mazes and dot-to-dot pictures for ages 5 to 7. Find them all at Yummy Fruits and Vegetables Coloring Book created by Rao Marupudi</p>',
      '<p>Count and Match Count each group. Draw a line to the matching number. 2 4 1 5 3</p>',
    ];
    const selfCheck = selfCheckInputs.map((input) => ({
      input,
      fix1: fixCrossSell(input),
      fix2: fixAnswerRun(input),
    }));

    return Response.json({
      scanned: seen.size,
      fix1Changed,
      fix2Changed,
      changedBooks,
      samples,
      debug: {
        totalScanned: seen.size,
        pagesContainingFindPhrase,
        firstThreeMatches,
        firstThreePageTextTails: firstThreeScanTails,
        selfCheck,
      },
      errors,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}