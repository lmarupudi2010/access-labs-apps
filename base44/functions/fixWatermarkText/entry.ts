// fixWatermarkText: strips our own domain watermark from BookPage.pageText.
// Standalone and independent of cleanBookPageOcrJunk (gate-locked, never writes).
// Admin-only, no apply key: calling it performs the fix.
// Deletes the domain token plus any separator immediately in front of it
// (middle dot, pipe, bullet or a standalone hyphen) and collapses the leftover
// double spaces. Everything else, including the words "Access Labs Apps", is
// left untouched, and a page that would end up with no visible text at all is
// left exactly as it was.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const PAGE_SIZE = 200;
const WRITE_BATCH = 40;
const PAUSE_MS = 1500;

// Optional protocol + optional "www." + the domain itself.
const DOMAIN_SRC = "(?:https?:\\/\\/)?(?:www\\.)?accesslabsapps\\.com";
const WATERMARK_RE = new RegExp("(?:\\s*[·|•]\\s*|\\s+-\\s*)?" + DOMAIN_SRC, "gi");
const HAS_WATERMARK_RE = /accesslabsapps\.com/i;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// How much visible text a piece of rich page text still has.
function visibleLength(html: unknown): number {
  return String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-zA-Z#0-9]+;/g, " ")
    .replace(/[\s\u00a0]+/g, "").length;
}

function cleanPageText(text: string): string {
  return text
    .replace(WATERMARK_RE, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\u00a0{2,}/g, "\u00a0");
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });

    const errors = [];
    const pending = [];
    let scanned = 0;
    let skippedEmptyPage = 0;

    // 1. Page through every BookPage record.
    let cursor;
    let paging = true;
    while (paging) {
      const page = await base44.asServiceRole.entities.BookPage.filter(
        {},
        { limit: PAGE_SIZE, sort: "created_date", cursor }
      );
      const items = page?.items || [];
      if (!items.length) break;

      for (const rec of items) {
        scanned++;
        const text = typeof rec.pageText === "string" ? rec.pageText : "";
        if (!HAS_WATERMARK_RE.test(text)) continue;

        const cleaned = cleanPageText(text);
        if (cleaned === text) continue;

        if (visibleLength(cleaned) === 0) {
          skippedEmptyPage++;
          continue;
        }

        pending.push({
          id: rec.id,
          bookId: rec.bookId,
          pageNumber: rec.pageNumber,
          pageText: cleaned,
        });
      }

      if (!page.has_more || !page.next_cursor) {
        paging = false;
      } else {
        cursor = page.next_cursor;
      }
    }

    // 2. Write back in small batches, pausing between them for the rate limit.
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
        // Salvage what we can one record at a time.
        for (const p of batch) {
          try {
            await base44.asServiceRole.entities.BookPage.update(p.id, { pageText: p.pageText });
            written.push({ bookId: p.bookId, pageNumber: p.pageNumber });
          } catch (recordError) {
            errors.push({ id: p.id, message: recordError.message });
          }
        }
      }

      if (i + WRITE_BATCH < pending.length) await sleep(PAUSE_MS);
    }

    // 3. Group the changes by book, with titles.
    const bookIds = Array.from(new Set(written.map((w) => w.bookId).filter(Boolean)));
    const titles = new Map();

    for (let i = 0; i < bookIds.length; i += 200) {
      const chunk = bookIds.slice(i, i + 200);
      try {
        const res = await base44.asServiceRole.entities.Book.filter(
          { id: { $in: chunk } },
          { limit: 200 }
        );
        for (const book of res?.items || []) titles.set(book.id, book.title || "");
      } catch (lookupError) {
        errors.push({ message: `book titles: ${lookupError.message}` });
      }
    }

    const grouped = new Map();
    for (const w of written) {
      const key = w.bookId || "";
      if (!grouped.has(key)) grouped.set(key, []);
      if (typeof w.pageNumber === "number") grouped.get(key).push(w.pageNumber);
    }

    const changedBooks = Array.from(grouped.entries()).map(([bookId, pages]) => ({
      bookId,
      title: titles.get(bookId) || "",
      pages: pages.sort((a, b) => a - b),
    }));

    return Response.json({
      scanned,
      changedRecords: written.length,
      changedBooks,
      skippedEmptyPage,
      errors,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}