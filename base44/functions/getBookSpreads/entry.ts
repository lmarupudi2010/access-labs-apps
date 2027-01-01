import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { guestColoringSampleSpreads } from '../../shared/coloringSample.js';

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

    // A paid coloring or activity book opens only its sample pages to a visitor
    // who has not bought it and has no membership that covers it. Story pages
    // stay behind the normal entitlement gate.
    const book = access.book || (await base44.asServiceRole.entities.Book.get(bookId).catch(() => null));
    const printable =
      !!book &&
      book.isPublished !== false &&
      (/coloring/i.test(String(book.bookType || "")) ||
        /activity/i.test(String(book.bookType || "")) ||
        String(book.category || "").trim().toLowerCase() === "coloring book");
    if (!access.hasAccess && !printable) {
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

    if (!access.hasAccess && printable) {
      return Response.json({ spreads: guestColoringSampleSpreads(spreads, book?.title || ""), sample: true });
    }
    return Response.json({ spreads, sample: false });
  } catch (error) {
    return internalError(error, "getBookSpreads");
  }
}