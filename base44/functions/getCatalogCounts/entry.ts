import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";

// Live catalogue totals for the marketing copy. BookPage is admin-only, so the
// counts are made with the service role; the function is a deliberately public
// read and returns nothing but totals.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const safe = (promise: Promise<any>, fallback: number) => promise.catch(() => fallback);

    const [books, products, pages, safety, printables, menus] = await Promise.all([
      safe(base44.asServiceRole.entities.Book.count({ isPublished: true }), 0),
      safe(base44.asServiceRole.entities.DigitalProduct.count({ isPublished: true }), 0),
      safe(base44.asServiceRole.entities.BookPage.count({}), 0),
      safe(base44.asServiceRole.entities.SafetyPrintable.count({ status: "published" }), 0),
      safe(base44.asServiceRole.entities.Printable.count({ isPublished: true }), 0),
      safe(base44.asServiceRole.entities.WeeklyMenu.count({ isPublished: true }), 0),
    ]);

    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

    return Response.json({
      books: num(books),
      products: num(products),
      pages: num(pages),
      safety: num(safety),
      printables: num(printables),
      menus: num(menus),
    });
  } catch (error) {
    console.error("getCatalogCounts failed", error);
    return internalError(error, "getCatalogCounts");
  }
}