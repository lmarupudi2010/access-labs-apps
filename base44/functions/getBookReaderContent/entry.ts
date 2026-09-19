import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { checkBookAccess } from '../../shared/entitlements.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });
    const access = await checkBookAccess(base44, user, bookId);
    if (!access.hasAccess) {
      return Response.json({ hasAccess: false, reason: access.reason }, { status: 403 });
    }
    const book = access.book;
    // Fetch protected page content via the service role — BookPage is admin-only
    // at the data layer, so it cannot be listed directly by guests.
    let pages = [];
    try {
      pages = await base44.asServiceRole.entities.BookPage.filter({ bookId, isPublished: true });
      pages.sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
    } catch {
      /* no pages yet */
    }
    // A book may ship a single self-contained HTML reader (one BookPage,
    // pageNumber 0, with readerHtml). Return it verbatim so the client can
    // render it in a sandboxed iframe; falls back to page-by-page otherwise.
    const htmlPage = pages.find((p) => p.readerHtml) || null;
    return Response.json({
      hasAccess: true,
      accessType: access.accessType,
      readerHtml: htmlPage ? htmlPage.readerHtml : null,
      book: {
        id: book.id,
        title: book.title,
        author: book.author,
        category: book.category,
        coverImageUrl: book.coverImageUrl,
        pageCount: book.pageCount,
      },
      pages: pages.map((p) => ({
        id: p.id,
        pageNumber: p.pageNumber,
        pageText: p.pageText,
        illustrationUrl: p.illustrationUrl,
        narrationUrl: p.narrationUrl,
        sentenceTimings: p.sentenceTimings,
        wordTimings: p.wordTimings,
      })),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}