import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';
import { internalError } from "../../shared/internalError.ts";
import { readCatalogCounts } from "../../shared/catalogCounts.ts";

// The free printables shelf shows one card per book, so its figure is the number
// of cards, not the number of flagged files: the parents and teachers guide
// first, then the worksheets and answer key, then any other flagged file.
const SHELF_PREFERENCE = [
  /parents and teachers guide/i,
  /worksheets and answer key/i,
  /complete book/i,
  /classroom reader/i,
];

const shelfRank = (title: unknown) => {
  const index = SHELF_PREFERENCE.findIndex((match) => match.test(String(title || "")));
  return index === -1 ? SHELF_PREFERENCE.length : index;
};

const shelfCardCount = (rows: any[]) => {
  const byBook = new Map<string, any>();
  for (const row of rows) {
    if (row.show_on_printables_shelf !== true) continue;
    if (!String(row.downloadUrl || "").trim()) continue;
    const key = String(row.related_book || `solo:${row.id}`);
    const current = byBook.get(key);
    if (!current || shelfRank(row.title) < shelfRank(current.title)) byBook.set(key, row);
  }
  return byBook.size;
};

// Public catalog totals. Only published counts and public facets leave the server.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const { counts, metadata } = await readCatalogCounts(base44);
    const Product = base44.entities.DigitalProduct;
    const [printables, freePrintables, digitalBooks, safetySheets, menus, printableSheets, pageGroups] = await Promise.all([
      Product.count({ isPublished: true, category: "Printable" }),
      Product.count({ isPublished: true, category: "Printable", isFree: true }),
      Product.count({ isPublished: true, category: { $in: ["eBook", "Book Collection"] } }),
      base44.entities.SafetyPrintable.count({ status: "published" }),
      base44.entities.WeeklyMenu.count({ isPublished: true }),
      // What the free printables page itself lists: a published sheet with a
      // file. Read to the last page, so the total is the whole set at any size.
      (async () => {
        const sheets = [];
        let cursor;
        do {
          const page = await base44.entities.Printable.filter(
            { isPublished: true },
            {
              limit: 500,
              fields: ["id", "title", "related_book", "downloadUrl", "show_on_printables_shelf"],
              ...(cursor ? { cursor } : {}),
            }
          );
          sheets.push(...page.items);
          cursor = page.has_more ? page.next_cursor : null;
        } while (cursor);
        return sheets;
      })(),
      // Protected page content stays private; only its aggregate total is returned.
      base44.asServiceRole.entities.BookPage.aggregate({ query: { bookId: { $in: metadata.map((book) => book.id) } }, groupBy: "bookId" }),
    ]);
    const ranges = metadata
      .filter((book) => !["Book Collection", "Coloring Book"].includes(book.category))
      .filter((book) => typeof book.age_min === "number" && typeof book.age_max === "number" && book.age_min >= 0 && book.age_max >= book.age_min);
    return Response.json({
      ...counts,
      illustratedPages: pageGroups.rows.reduce((total, row) => total + row.count, 0),
      printables, freePrintables, digitalBooks, safetySheets, menus,
      printablesLibrary: shelfCardCount(printableSheets),
      ageMin: ranges.length ? Math.min(...ranges.map((book) => book.age_min)) : null,
      ageMax: ranges.length ? Math.min(13, Math.max(...ranges.map((book) => book.age_max))) : null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("getCatalogCounts failed", error);
    return internalError(error, "getCatalogCounts");
  }
}