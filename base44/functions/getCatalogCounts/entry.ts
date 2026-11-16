import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";

// The single source of every figure the site shows. One definition each, so the
// hero, the pillars, About, the Shop and the club page can never disagree. The
// matching formatters (showCount, storiesLabel, …) live in src/lib/catalogCounts.js
// and nothing else in the app may state one of these numbers:
//   stories          → published books that have read-along pages
//   illustratedPages → the story pages of those same published books
//   printables       → published printable DigitalProducts, single sheets and
//                      packs; a bundle is its own category and is excluded
//   safetySheets     → published SafetyPrintable records
//   digitalProducts  → published DigitalProducts with isFree false (paid items)
//   publishedBooks   → every published Book record, read-along or not
//   menus            → published WeeklyMenu records
// The function is a deliberately public read and returns nothing but totals.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const safe = (promise: Promise<any>, fallback: any) => promise.catch(() => fallback);

    const [publishedBooks, coloringBooks, readAlongBooks, safetySheets, digitalRows, menus] = await Promise.all([
      safe(base44.asServiceRole.entities.Book.count({ isPublished: true }), 0),
      safe(
        base44.asServiceRole.entities.Book.count({ isPublished: true, category: "Coloring Book" }),
        0
      ),
      safe(
        base44.asServiceRole.entities.Book.filter(
          { isPublished: true, readAlongEnabled: { $ne: false } },
          "sortOrder",
          500
        ),
        []
      ),
      safe(base44.asServiceRole.entities.SafetyPrintable.count({ status: "published" }), 0),
      safe(
        base44.asServiceRole.entities.DigitalProduct.filter(
          { isPublished: true },
          "sort_order",
          500
        ),
        []
      ),
      safe(base44.asServiceRole.entities.WeeklyMenu.count({ isPublished: true }), 0),
    ]);

    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

    // Every Book record in the library, published or still a draft — the whole
    // shelf the owner has built. The home page's own count line quotes this.
    const libraryBooks = await safe(base44.asServiceRole.entities.Book.count({}), 0);

    // Both digital figures come from this one list, so they can never drift:
    // printables are the printable sheets and packs (a bundle is its own
    // category, so a bundle is never counted as a printable), and digital
    // products are the paid ones — published records with isFree false.
    const digitalList: any[] = Array.isArray(digitalRows) ? digitalRows : [];
    const isPrintableRow = (row: any) =>
      String(row?.category || "").toLowerCase() === "printable";
    const printables = digitalList.filter(isPrintableRow).length;
    const freePrintables = digitalList.filter(
      (row: any) => isPrintableRow(row) && row?.isFree === true
    ).length;
    const digitalProducts = digitalList.filter((row: any) => row?.isFree !== true).length;
    // A digital book is a published digital edition — an eBook or a book
    // collection — never a printable sheet or a pack.
    const digitalBooks = digitalList.filter(
      (row: any) =>
        row?.isPublished !== false &&
        ["eBook", "Book Collection"].includes(String(row?.category || ""))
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
      stories: num(stories),
      illustratedPages: num(pages),
      printables: num(printables),
      freePrintables: num(freePrintables),
      safetySheets: num(safetySheets),
      digitalProducts: num(digitalProducts),
      // The library split a parent sees: stories, coloring books and digital
      // editions, each counted from its own record type.
      coloringBooks: num(coloringBooks),
      digitalBooks: num(digitalBooks),
      menus: num(menus),
      // Every published book record, read-along or not. A catalogue-wide label
      // ("N published books") must use this, never `stories`.
      publishedBooks: num(publishedBooks),
      // Every Book record the owner has, drafts included.
      libraryBooks: num(libraryBooks),
      ageMin,
      ageMax,
    });
  } catch (error) {
    console.error("getCatalogCounts failed", error);
    return internalError(error, "getCatalogCounts");
  }
}