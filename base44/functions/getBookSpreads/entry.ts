import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { checkBookAccess } from '../../shared/entitlements.ts';

// Returns illustrated spread image URLs for a book's BookPage records.
// BookPage is admin-only, so we use the service role — but we only expose
// image URLs (pageNumber + illustrationUrl), never the protected pageText.
// Access is gated by checkBookAccess (published + entitlement), matching
// getBookReaderContent.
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
    if (!access.hasAccess) {
      return Response.json({ error: "access denied" }, { status: 403 });
    }

    const pages = await base44.asServiceRole.entities.BookPage.filter({ bookId });
    const spreads = (pages || [])
      .filter((p) => p.illustrationUrl && (p.pageNumber || 0) > 0)
      .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
      .map((p) => ({
        pageNumber: p.pageNumber,
        illustrationUrl: p.illustrationUrl,
      }));

    return Response.json({ spreads });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}