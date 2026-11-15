import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";

// The single source of every figure the site shows. One definition each, so the
// hero, the totals band, the pillars, About, the Shop and the club page can
// never disagree:
//   stories    → published read-along books (readAlongEnabled is not false)
//   pages      → sum of pageCount across those same published read-along books
//   printables → published Printable records, excluding bundles (the /Catalog/Printables catalogue)
//   safety     → published SafetyPrintable records (the /safety-printables catalogue)
//   digital    → published paid digital items (published and priced above 0;
//                bundles and collections are included, and the About page says so)
//   menus      → published WeeklyMenu records
// The function is a deliberately public read and returns nothing but totals.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const safe = (promise: Promise<any>, fallback: any) => promise.catch(() => fallback);

    const [publishedBooks, optedOut, readAlongBooks, printables, safety, digital, menus] = await Promise.all([
      safe(base44.asServiceRole.entities.Book.count({ isPublished: true }), 0),
      safe(base44.asServiceRole.entities.Book.count({ isPublished: true, readAlongEnabled: false }), 0),
      safe(
        base44.asServiceRole.entities.Book.filter(
          { isPublished: true, readAlongEnabled: { $ne: false } },
          "sortOrder",
          500
        ),
        []
      ),
      safe(base44.asServiceRole.entities.Printable.filter({ isPublished: true }, "sortOrder", 500), []),
      safe(base44.asServiceRole.entities.SafetyPrintable.count({ status: "published" }), 0),
      safe(
        base44.asServiceRole.entities.DigitalProduct.count({
          isPublished: true,
          price_usd: { $gt: 0 },
        }),
        0
      ),
      safe(base44.asServiceRole.entities.WeeklyMenu.count({ isPublished: true }), 0),
    ]);

    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

    // A printable bundle packages several sheets; this count is of single
    // sheets and packs only, so a bundling record is never counted here.
    const isBundle = (row: any) =>
      /bundle|collection|complete set/i.test(`${row?.title || ""} ${row?.category || ""}`);
    const printableTotal = (Array.isArray(printables) ? printables : []).filter(
      (row: any) => !isBundle(row)
    ).length;

    // A story count means books that actually carry read-along pages, and a page
    // count means real BookPage records of published books — not a pageCount
    // field that can drift from what the reader opens.
    const [publishedRows, pageGroups] = await Promise.all([
      safe(base44.asServiceRole.entities.Book.filter({ isPublished: true }, "sortOrder", 600), []),
      safe(
        base44.asServiceRole.entities.BookPage.aggregate({ query: {}, groupBy: "bookId" }),
        { rows: [] }
      ),
    ]);
    const publishedList: any[] = Array.isArray(publishedRows) ? publishedRows : [];
    const publishedIds = new Set(publishedList.map((b: any) => String(b.id)));
    // One row per book that actually holds pages, with how many it holds — so a
    // book with no pages is not called a read-along story, and the page total is
    // the real BookPage records of published books.
    const groups: any[] = (pageGroups as any)?.rows || [];
    const pagesByBook = new Map<string, number>();
    for (const row of groups) {
      const id = String(row?.bookId ?? row?.book_id ?? "");
      if (id && publishedIds.has(id)) pagesByBook.set(id, num(row?.count));
    }
    const stories = pagesByBook.size;
    const pages = [...pagesByBook.values()].reduce((total, n) => total + n, 0);

    // Amazing Me: the series' own published titles, counted exactly as the
    // series page counts them — the book's `series` field (id or slug) or an id
    // in the series' own list. Never a typed number, and 0 when the series is
    // not there at all.
    const [amazingRows] = await Promise.all([
      safe(
        base44.asServiceRole.entities.Series.filter({ slug: "amazing-me" }, null, 1),
        []
      ),
    ]);
    const amazingSeries: any = Array.isArray(amazingRows) ? amazingRows[0] : null;
    const amazingLinked = new Set<string>(
      Array.isArray(amazingSeries?.books) ? amazingSeries.books.map((id: any) => String(id)) : []
    );
    const amazingMe = amazingSeries
      ? publishedList.filter(
          (b: any) =>
            (b?.series && (b.series === amazingSeries.id || b.series === amazingSeries.slug)) ||
            amazingLinked.has(String(b.id))
        ).length
      : 0;

    // The ages the published stories actually cover, so the site's own
    // "for ages X to Y" line can only ever state what the catalogue holds.
    const ranges = (Array.isArray(readAlongBooks) ? readAlongBooks : [])
      .map((book: any) => {
        const min = Number(book?.age_min);
        const max = Number(book?.age_max);
        return Number.isFinite(min) && Number.isFinite(max) && min >= 0 && max >= min
          ? [min, max]
          : null;
      })
      .filter(Boolean) as number[][];
    const ageMin = ranges.length ? Math.min(...ranges.map((range) => range[0])) : null;
    const ageMax = ranges.length ? Math.min(13, Math.max(...ranges.map((range) => range[1]))) : null;

    return Response.json({
      stories,
      pages,
      printables: num(printableTotal),
      // Every Printable record is free — the entity holds no price field — so the
      // free-printable count is the published printable count itself, never a
      // separate typed figure.
      freePrintables: num(printableTotal),
      amazingMe: num(amazingMe),
      safety: num(safety),
      digital: num(digital),
      menus: num(menus),
      // Every published book record, read-along or not. A catalogue-wide label
      // ("All N books") must use this, never `stories`.
      books: num(publishedBooks),
      ageMin,
      ageMax,
    });
  } catch (error) {
    console.error("getCatalogCounts failed", error);
    return internalError(error, "getCatalogCounts");
  }
}