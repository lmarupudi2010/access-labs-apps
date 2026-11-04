import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';

// Returns each illustrated spread as an image + text pair (pageNumber,
// illustrationUrl, pageText) for a book's BookPage records. BookPage is
// admin-only, so we use the service role — access is gated by
// checkBookAccess (published + entitlement), the same gate as
// getBookReaderContent, so a page's text reaches only callers entitled to
// read that book.
export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const bookId = body?.bookId;
    if (!bookId || typeof bookId !== "string") {
      return Response.json({ error: "bookId is required" }, { status: 400 });
    }

    // Enforce the same entitlement gate as getBookReaderContent: rejects
    // unpublished books and non-entitled callers.
    const access = await checkBookAccess(base44, user, bookId);

    // Coloring books are free printable activity books: their illustrated pages are
    // the preview itself (no story text to protect), so they are readable without an
    // entitlement. Every other book still needs the normal entitlement gate.
    let allowed = access.hasAccess;
    if (!allowed) {
      const book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
      allowed =
        !!book &&
        book.isPublished !== false &&
        String(book.category || "").trim().toLowerCase() === "coloring book";
    }
    if (!allowed) {
      return Response.json({ error: "access denied" }, { status: 403 });
    }

    const pages = await base44.asServiceRole.entities.BookPage.filter({ bookId });
    const spreads = (pages || [])
      .filter((p) => p.illustrationUrl && (p.pageNumber || 0) > 0)
      .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
      .map((p) => ({
        pageNumber: p.pageNumber,
        illustrationUrl: p.illustrationUrl,
        pageText: p.pageText || "",
      }));

    return Response.json({ spreads });
  } catch (error) {
    return internalError(error, "getBookSpreads");
  }
}