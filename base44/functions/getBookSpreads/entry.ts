import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

// Returns illustrated spread image URLs for a book's BookPage records.
// BookPage is admin-only, so we use the service role — but we only expose
// image URLs (pageNumber + illustrationUrl), never the protected pageText.
export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const bookId = body?.bookId;
    if (!bookId || typeof bookId !== "string") {
      return Response.json({ error: "bookId is required" }, { status: 400 });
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