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
    // A book may ship a self-contained HTML reader split across chunk records
    // (pageNumber 0, -1, -2, ... with readerHtml). Concatenate in order
    // 0, -1, -2, ... (descending pageNumber) so chunk 0 leads; single-chunk
    // books are identical to before. Falls back to page-by-page otherwise.
    const chunkPages = pages
      .filter((p) => p.readerHtml && (p.pageNumber || 0) <= 0)
      .sort((a, b) => (b.pageNumber || 0) - (a.pageNumber || 0));
    const readerHtml = chunkPages.length ? chunkPages.map((p) => p.readerHtml).join('') : null;
    // For PDF-imported books, mint a short-lived signed URL for the private
    // source PDF so the reader can render page images client-side. Only minted
    // after access is confirmed; the raw sourcePdfUrl is never returned.
    let pdfSignedUrl = null;
    if (book.sourcePdfUrl) {
      try {
        const signed = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
          file_uri: book.sourcePdfUrl,
          expires_in: 3600,
        });
        pdfSignedUrl = signed?.signed_url || null;
      } catch {
        pdfSignedUrl = null;
      }
    }
    return Response.json({
      hasAccess: true,
      accessType: access.accessType,
      readerHtml,
      pdfSignedUrl,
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