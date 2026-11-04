import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";

// "Look inside" preview: the first three illustrated spreads of a published
// book, as illustration + page number only. BookPage is admin-only and the
// story text itself is never public, so this returns art (and no text) rather
// than opening the reader — the full story still needs an entitlement.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const bookId = typeof body?.bookId === "string" ? body.bookId : "";
    if (!bookId) return Response.json({ error: "bookId is required" }, { status: 400 });

    const base44 = createClientFromRequest(req);

    const book = await base44.asServiceRole.entities.Book
      .get(bookId)
      .catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));
    if (!book || book.isPublished === false) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const pages = await base44.asServiceRole.entities.BookPage.filter({ bookId });
    const spreads = (pages || [])
      .filter((p: any) => p.illustrationUrl && Number(p.pageNumber || 0) > 0)
      .sort((a: any, b: any) => Number(a.pageNumber) - Number(b.pageNumber))
      .slice(0, 3)
      .map((p: any) => ({ pageNumber: p.pageNumber, illustrationUrl: p.illustrationUrl }));

    return Response.json({ title: book.title || "", spreads });
  } catch (error) {
    console.error("getBookPreview failed", error);
    return internalError(error, "getBookPreview");
  }
}