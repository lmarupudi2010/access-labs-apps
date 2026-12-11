import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { fetchReaderContent } from '../../shared/readerContent.ts';
import { checkIpRateLimit } from '../../shared/ipRateLimit.ts';
import { readForMeAudioForReader } from '../../shared/readForMeAudio.js';

function firstHalfPages(pages) {
  const story = (pages || []).filter((page) => Number(page?.pageNumber) > 0);
  const keep = Math.max(story.length ? 1 : 0, Math.ceil(story.length / 2));
  return story.slice(0, keep);
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });
    const access = await checkBookAccess(base44, user, bookId, {
      guestPassToken: body.guestPassToken,
    });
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
      const full = await fetchReaderContent(base44, access.book);
      const pages = firstHalfPages(full.pages);
      return Response.json({
        hasAccess: true,
        accessType: "half_preview",
        halfPreview: true,
        totalPageCount: (full.pages || []).filter((page) => Number(page?.pageNumber) > 0).length,
        ...full,
        readerHtml: null,
        pdfSignedUrl: null,
        pages,
        readForMeAudio: readForMeAudioForReader(full.readForMeAudio, { samplePages: pages }),
        book: { ...full.book, pageCount: pages.length },
      });
    }
    if (!access.hasAccess) {
      return Response.json({ hasAccess: false, reason: access.reason }, { status: 403 });
    }
    const content = await fetchReaderContent(base44, access.book);
    return Response.json({
      hasAccess: true,
      accessType: access.accessType,
      ...content,
    });
  } catch (error) {
    return internalError(error, "getBookReaderContent");
  }
}