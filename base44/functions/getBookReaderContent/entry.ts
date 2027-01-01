import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { fetchReaderContent } from '../../shared/readerContent.ts';
import { isFreeHalfBook } from '../../shared/freeHalfAllowlist.js';
import { checkIpRateLimit } from '../../shared/ipRateLimit.ts';
import { readForMeAudioForReader } from '../../shared/readForMeAudio.js';
import { isColoringAccessBook } from '../../shared/coloringAccess.js';

function firstHalfPages(pages) {
  const story = (pages || []).filter((page) => Number(page?.pageNumber) > 0);
  const keep = Math.max(story.length ? 1 : 0, Math.ceil(story.length / 2));
  return story.slice(0, keep);
}

function rowsOf(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  return [];
}

async function listPublishedBooks(base44) {
  const books = [];
  let cursor = null;
  do {
    const page = await base44.asServiceRole.entities.Book.filter(
      { isPublished: true },
      { limit: 500, ...(cursor ? { cursor } : {}) }
    );
    const items = rowsOf(page);
    books.push(...items);
    cursor = page?.has_more ? page.next_cursor : null;
    if (Array.isArray(page)) break;
  } while (cursor);
  return books;
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });
    // `peek` (the offline size estimate) never records an open, so on a capped
    // plan it gets the pages only of a book already opened this month.
    const peek = body.peek === true;
    const access = await checkBookAccess(base44, user, bookId, {
      guestPassToken: body.guestPassToken,
      readCap: peek ? "opened" : "count",
    });
    // Coloring books have no reader. Access delivers the PDF through download
    // and the canvas, never the story pages.
    if (isColoringAccessBook(access.book)) {
      return Response.json(
        { hasAccess: false, reason: "coloring_pdf_only", readCap: access.readCap || null },
        { status: 403 }
      );
    }
    // A Free half stories sample: a guest may read the first half, and no more.
    // The rest of the pages, the PDF, and the HTML edition stay on the server.
    const halfSample = body.sample === "half" && !user;
    if (halfSample) {
      // The half sample is a guest taster, so it carries no credential. It is
      // capped per visitor instead, so the opening half of the paid catalogue
      // cannot be pulled in bulk by a script.
      const allowed = await checkIpRateLimit(base44, req, {
        prefix: "book_half_sample",
        windowMs: 24 * 60 * 60 * 1000,
        max: 30,
      });
      if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });
      if (!access.book || access.reason === "not_found" || access.reason === "read_along_disabled") {
        return Response.json({ hasAccess: false, reason: access.reason || "not_found" }, { status: 403 });
      }
      const catalog = await listPublishedBooks(base44);
      if (!isFreeHalfBook(access.book, catalog)) {
        return Response.json({ hasAccess: false, reason: "auth_required" }, { status: 403 });
      }
      const full = await fetchReaderContent(base44, access.book, { readOnly: true });
      const pages = firstHalfPages(full.pages);
      return Response.json({
        hasAccess: true,
        accessType: "half_preview",
        halfPreview: true,
        totalPageCount: (full.pages || []).filter((page) => Number(page?.pageNumber) > 0).length,
        readerHtml: null,
        pdfSignedUrl: null,
        pages,
        readForMeAudio: readForMeAudioForReader(full.readForMeAudio, { samplePages: pages }),
        book: {
          id: full.book?.id,
          title: full.book?.title,
          author: full.book?.author,
          category: full.book?.category,
          coverImageUrl: full.book?.coverImageUrl,
          pageCount: pages.length,
          translations: {},
          hindiStoryText: "",
          hindiPilot: false,
          hasSpanishEdition: !!full.book?.hasSpanishEdition,
          esTitle: full.book?.esTitle || "",
          spanishReviewedByHuman: false,
          discussionQuestions: [],
          readAlongUrl: "",
          readToMyselfUrl: "",
          completePdfUrl: "",
        },
      });
    }
    // A member past the plan's monthly cap gets the same sample a guest gets
    // (the first half, no PDF, no HTML edition), flagged so the reader offers
    // the top-up. Nothing is recorded for it.
    if (access.reason === "book_limit_reached" && access.book && !peek) {
      const full = await fetchReaderContent(base44, access.book);
      const pages = firstHalfPages(full.pages);
      return Response.json({
        hasAccess: true,
        accessType: "limit_sample",
        halfPreview: true,
        limitReached: true,
        readCap: access.readCap,
        totalPageCount: (full.pages || []).filter((page) => Number(page?.pageNumber) > 0).length,
        ...full,
        readerHtml: null,
        pdfSignedUrl: null,
        pages,
        readForMeAudio: readForMeAudioForReader(full.readForMeAudio, { samplePages: pages }),
        // A capped member gets the sample only, so the whole edition is not
        // handed over with it.
        book: { ...full.book, pageCount: pages.length, editionUrl: "" },
      });
    }
    if (!access.hasAccess) {
      return Response.json(
        { hasAccess: false, reason: access.reason, readCap: access.readCap || null },
        { status: 403 }
      );
    }
    const content = await fetchReaderContent(base44, access.book);
    return Response.json({
      hasAccess: true,
      accessType: access.accessType,
      readCap: access.readCap || null,
      ...content,
    });
  } catch (error) {
    return internalError(error, "getBookReaderContent");
  }
}