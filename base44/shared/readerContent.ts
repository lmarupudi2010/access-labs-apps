// Shared reader-content fetcher. Returns the protected page payload (page text,
// illustrations, narration, timings) plus a short-lived signed PDF URL for
// PDF-imported books. Used by getBookReaderContent (entitled readers) and
// getReadyBookContent (Ready-to-Publish preview). Runs as the service role:
// BookPage is admin-only at the data layer, so it cannot be listed by guests.

import { estimateTimings, hasWordTimings, ESTIMATED_TIMING_SOURCE } from './timingEstimator.ts';
import { signPrivateFileRef } from './r2Storage.ts';
import { parseReadForMeHtml } from './readForMeHtml.ts';
import { isSafeExternalUrl } from './ssrfGuard.ts';
import { buildReadForMeAudio } from './readForMeAudio.js';
import { readBookFiles } from './bookFiles.ts';
import { pageRows, pagesNeedStoryText, storyPagesFromPdfUrl } from './pdfStoryPages.ts';

// An edition file is a few megabytes of HTML; nothing larger is a book.
const MAX_EDITION_BYTES = 16 * 1024 * 1024;

// Pacing written onto the pages an edition was split into. It is proportional,
// not a recorded read-along timing, but the reader rescales it to the real audio
// duration, so the words highlight in step with the narration.
const EDITION_PACING_SOURCE = 'edition_proportional';

// A book whose Read for Me edition is an HTML file but which has no BookPage
// records yet (its edition was never split into pages): read the edition once,
// split it into pages, and keep them, so the reader opens the title like any
// other instead of showing a placeholder. The write is what makes this a
// one-time cost — the next open reads the pages straight from the records.
async function pagesFromReadAlongEdition(base44, book) {
  let url = String(book?.readAlongUrl || '').trim();
  // On a paid book the edition address is hidden from ordinary reads, so the
  // caller's copy may not carry it: read it again with the service role. It is
  // only fetched here on the server and never returned.
  if (!url && book?.id) {
    const row = await base44.asServiceRole.entities.Book.get(book.id).catch(() => null);
    url = String(row?.readAlongUrl || '').trim();
  }
  if (!/^https?:\/\//i.test(url) || !isSafeExternalUrl(url)) return [];

  const existing = await base44.asServiceRole.entities.BookPage
    .filter({ bookId: book.id })
    .catch(() => []);
  if (Array.isArray(existing) && existing.length > 0) return existing;

  const res = await fetch(url, { signal: AbortSignal.timeout(60000) }).catch(() => null);
  if (!res || !res.ok) return [];
  const html = await res.text();
  if (!html || html.length > MAX_EDITION_BYTES) return [];

  const parsed = parseReadForMeHtml(html, { title: book.title });
  if (parsed.length === 0) return [];

  const made = [];
  for (let i = 0; i < parsed.length; i += 100) {
    const batch = parsed.slice(i, i + 100).map((page) => ({
      bookId: book.id,
      pageNumber: page.pageNumber,
      pageText: page.pageText,
      // These pages are paced against the audio as it plays (proportional to the
      // page's own words), so Read for Me highlights as it speaks without
      // shipping a timing blob for every one of a few hundred pages.
      timingSource: EDITION_PACING_SOURCE,
      isPublished: true,
    }));
    const created = await base44.asServiceRole.entities.BookPage.bulkCreate(batch).catch(() => null);
    if (Array.isArray(created)) made.push(...created);
  }
  console.log('read-for-me edition split into pages', book.id, 'pages', made.length);
  return made;
}

// A short-lived link to the book's own Complete PDF. The source PDF comes
// first; the private copy and the stored complete-book file cover titles whose
// source address was never written.
async function readerPdfUrl(base44: any, book: any, bookRow: any) {
  const sourcePdfRef = bookRow?.sourcePdfUrl || book?.sourcePdfUrl || null;
  if (sourcePdfRef) {
    const signed = await signPrivateFileRef(base44, sourcePdfRef, 3600);
    if (signed) return signed;
  }
  const found = await readBookFiles(base44, book?.id).catch(() => null);
  return String(found?.files?.completePdf || "").trim() || null;
}

// Fill missing reader pages, or missing page text, from the book's own PDF.
// Existing illustrations stay. A read-only sample gets the words in the
// response and does not write them.
async function pagesFromCompletePdf(
  base44: any,
  book: any,
  pages: any[],
  pdfUrl: string,
  readOnly: boolean
) {
  const story = await storyPagesFromPdfUrl(pdfUrl);
  if (!story.length) return [];
  const existing = (pages || [])
    .filter((page) => Number(page?.pageNumber) > 0)
    .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));

  if (!existing.length) {
    const made = story.map((page, index) => ({
      bookId: book.id,
      pageNumber: index + 1,
      pageText: page.pageText,
      illustrationUrl: "",
      isPublished: true,
    }));
    if (!readOnly) {
      const created = await base44.asServiceRole.entities.BookPage.bulkCreate(made).catch(() => null);
      if (Array.isArray(created) && created.length) return created;
    }
    return made;
  }

  const filled = existing.map((page, index) => ({
    ...page,
    pageText: String(page.pageText || "").trim() ? page.pageText : story[index]?.pageText || page.pageText,
  }));
  if (!readOnly) {
    const updates = filled
      .filter((page, index) => page.id && page.pageText && page.pageText !== existing[index].pageText)
      .map((page) => ({ id: page.id, pageText: page.pageText }));
    if (updates.length) {
      await base44.asServiceRole.entities.BookPage.bulkUpdate(updates).catch(() => null);
    }
  }
  return filled;
}

export async function fetchReaderContent(base44, book, options: { readOnly?: boolean } = {}) {
  const readOnly = options.readOnly === true;
  let pages = [];
  try {
    pages = pageRows(await base44.asServiceRole.entities.BookPage.filter({ bookId: book.id, isPublished: true }));
    pages.sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
  } catch {
    /* no pages yet */
  }
  // No pages stored, but the book carries a Read for Me edition: split that
  // edition into pages now rather than leaving the reader empty.
  if (pages.length === 0 && !readOnly) {
    pages = await pagesFromReadAlongEdition(base44, book);
    pages.sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
  }

  // The stored book is re-read once: paid file addresses are hidden from the
  // caller, and a story with no page text still has its own Complete PDF.
  let bookRow = null;
  try {
    bookRow = await base44.asServiceRole.entities.Book.get(book.id);
  } catch {
    /* keep the caller's copy */
  }
  let pdfSignedUrl = await readerPdfUrl(base44, book, bookRow);
  if (pagesNeedStoryText(pages) && pdfSignedUrl) {
    const filled = await pagesFromCompletePdf(base44, book, pages, pdfSignedUrl, readOnly).catch(() => []);
    if (filled.length) pages = filled;
  }

  // Estimate + cache per-word timings for pages that have none. Real
  // ReadAlong_Timing data (when present) is never overwritten. The estimate
  // is cached on the BookPage record so it's computed once, not on every load.
  // A long book with no narration audio has no use for estimated pacing: the
  // device's own voice reads it and highlights as it speaks, so computing and
  // shipping a timing blob per page for 320 pages only made the first open slow.
  // Books with real narration, and every short book, keep their timings.
  // A long book is always opened without estimated timings: they are never used
  // to karaoke-highlight (only real read-along timing is), and computing and
  // shipping a timing blob for every one of 300+ pages made the first open slow.
  const skipEstimates = pages.length > 100;
  const timingUpdates = [];
  for (const p of pages) {
    if (skipEstimates) break;
    // Skip chunk pages (readerHtml, pageNumber <= 0) — they have no story text.
    if (p.readerHtml && (p.pageNumber || 0) <= 0) continue;
    // Already cached: keep the timings, but stamp (or backfill) their provenance.
    // Rows written before the marker existed carry no timingSource, and this
    // module is the only writer of BookPage.wordTimings (real ReadAlong_Timing
    // data lives in its own entity) — so the marker is set once, and the reader
    // knows not to karaoke-highlight an estimate.
    if (hasWordTimings(p)) {
      // Only a page with no provenance at all is stamped as an estimate; a page
      // that carries its own pacing (an edition split into pages) keeps it.
      if (!p.timingSource) {
        p.timingSource = ESTIMATED_TIMING_SOURCE;
        timingUpdates.push({ id: p.id, timingSource: ESTIMATED_TIMING_SOURCE });
      }
      continue;
    }
    // Skip pages with no extractable text.
    const plain = String(p.pageText || '').replace(/<[^>]+>/g, ' ').trim();
    if (!plain) continue;
    const estimated = estimateTimings(p.pageText, p.durationMs || null);
    p.wordTimings = estimated.wordTimings;
    p.sentenceTimings = estimated.sentenceTimings;
    p.timingSource = ESTIMATED_TIMING_SOURCE;
    timingUpdates.push({
      id: p.id,
      wordTimings: estimated.wordTimings,
      sentenceTimings: estimated.sentenceTimings,
      timingSource: ESTIMATED_TIMING_SOURCE,
    });
  }
  if (!readOnly && timingUpdates.length > 0) {
    try {
      await base44.asServiceRole.entities.BookPage.bulkUpdate(timingUpdates);
    } catch {
      /* cache write failure is non-fatal — timings are still in the response */
    }
  }
  // A book may ship a self-contained HTML reader split across chunk records
  // (pageNumber 0, -1, -2, ... with readerHtml). Concatenate in order
  // 0, -1, -2, ... (descending pageNumber) so chunk 0 leads; single-chunk
  // books are identical to before. Falls back to page-by-page otherwise.
  const chunkPages = pages
    .filter((p) => p.readerHtml && (p.pageNumber || 0) <= 0)
    .sort((a, b) => (b.pageNumber || 0) - (a.pageNumber || 0));
  const readerHtml = chunkPages.length ? chunkPages.map((p) => p.readerHtml).join('') : null;
  // For PDF-imported books, mint a short-lived signed URL for the private
  // source PDF so the reader can render page images client-side (R2-presigned
  // for intake-stored PDFs, app private storage for anything older). Only
  // minted after access is confirmed; the raw sourcePdfUrl is never returned.
  // The reference itself is hidden from ordinary reads by a field-level rule,
  // so it is re-read here with the service role.
  if (!pdfSignedUrl) {
    pdfSignedUrl = await readerPdfUrl(base44, book, bookRow);
  }
  // Fetch available translations (e.g. Hindi pilot) for this book. The text
  // lives in BookTranslation, parallel to Book.storyText — never overwrites
  // the English storyText or BookPage.pageText.
  let translations = {};
  try {
    const trs = await base44.asServiceRole.entities.BookTranslation.filter({ bookId: book.id });
    for (const tr of (trs || [])) {
      if (tr.language && tr.text) {
        translations[tr.language] = { text: tr.text, isPilot: !!tr.isPilot, title: tr.title || "" };
      }
    }
  } catch { /* no translations — non-fatal */ }

  return {
    readerHtml,
    pdfSignedUrl,
    book: {
      id: book.id,
      title: book.title,
      author: book.author,
      category: book.category,
      coverImageUrl: book.coverImageUrl,
      pageCount: book.pageCount,
      translations,
      // Spanish pilot edition: the reader shows its language switch only when
      // every page carries a translation (hasSpanishEdition).
      hasSpanishEdition: !!book.hasSpanishEdition,
      esTitle: book.esTitle || "",
      spanishReviewedByHuman: !!book.spanishReviewedByHuman,
      hindiStoryText: (bookRow && bookRow.hindiStoryText) || book.hindiStoryText || "",
      hindiPilot: !!((bookRow && bookRow.hindiPilot) || book.hindiPilot),
      discussionQuestions: Array.isArray(book.discussionQuestions) ? book.discussionQuestions : [],
      // A book whose Read for Me edition was never split into pages, and which
      // has no page records at all, is read on that edition itself. The address
      // is handed only to a caller whose access was confirmed here — never on a
      // sample — so a published title opens its story instead of a placeholder.
      editionUrl:
        readOnly || pages.length > 0 || readerHtml
          ? ""
          : String(bookRow?.readAlongUrl || book.readAlongUrl || "").trim(),
    },
    pages: pages.map((p) => ({
      id: p.id,
      pageNumber: p.pageNumber,
      pageText: p.pageText,
      // Spanish text for this same page (same illustration, same page number).
      // Served only to an entitled reader, exactly like pageText.
      textEs: p.textEs || null,
      illustrationUrl: p.illustrationUrl,
      // The page's own description of its picture, used as the illustration's
      // alt text and by the enlarged view. Empty keeps the reader's generic
      // "Illustration for page N" wording.
      illustration_alt: p.illustration_alt || null,
      narrationUrl: p.narrationUrl,
      sentenceTimings: skipEstimates ? null : p.sentenceTimings,
      wordTimings: skipEstimates ? null : p.wordTimings,
      // Provenance: the reader refuses to karaoke-highlight estimated timings.
      timingSource: p.timingSource || null,
    })),
    // What the Read-for-Me player can play: the recorded tracks (one per page)
    // and whether the other pages are read aloud on demand. Only ever returned
    // with the pages it belongs to, after the caller's access check.
    readForMeAudio: buildReadForMeAudio(pages, book),
  };
}