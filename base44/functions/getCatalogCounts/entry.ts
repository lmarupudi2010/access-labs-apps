import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';
import { internalError } from "../../shared/internalError.ts";
import { readCatalogCounts } from "../../shared/catalogCounts.ts";
import { readCatalogSnapshot, saveCatalogSnapshot, SNAPSHOT_FRESH_MS } from "../../shared/catalogSnapshot.ts";

const SNAPSHOT_KEY = "catalogCounts";
const NO_STORE = { "Cache-Control": "no-store" };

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

// The book totals and facets, then the public figures that sit beside them. The
// book read is all-or-nothing — a partial catalogue would be a wrong total — but
// one side figure failing keeps the previous value instead of blanking the rest.
async function computeCounts(base44: any, previous: any) {
  const { counts, metadata } = await readCatalogCounts(base44);
  const Product = base44.entities.DigitalProduct;
  const settle = async (read: Promise<any>, fallback: any) => {
    try {
      return await read;
    } catch (error) {
      console.error("getCatalogCounts partial read failed", error);
      return fallback;
    }
  };
  const [printables, freePrintables, digitalBooks, safetySheets, menus, printableSheets, pageGroups] = await Promise.all([
    settle(Product.count({ isPublished: true, category: "Printable" }), previous.printables ?? null),
    settle(Product.count({ isPublished: true, category: "Printable", isFree: true }), previous.freePrintables ?? null),
    settle(Product.count({ isPublished: true, category: { $in: ["eBook", "Book Collection"] } }), previous.digitalBooks ?? null),
    settle(base44.entities.SafetyPrintable.count({ status: "published" }), previous.safetySheets ?? null),
    settle(base44.entities.WeeklyMenu.count({ isPublished: true }), previous.menus ?? null),
    // What the free printables page itself lists: a published sheet with a
    // file. Read to the last page, so the total is the whole set at any size.
    settle((async () => {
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
    })(), null),
    // Protected page content stays private; only its aggregate total is returned.
    settle(
      base44.asServiceRole.entities.BookPage.aggregate({ query: { bookId: { $in: metadata.map((book) => book.id) } }, groupBy: "bookId" }),
      null
    ),
  ]);
  const ranges = metadata
    .filter((book) => !["Book Collection", "Coloring Book"].includes(book.category))
    .filter((book) => typeof book.age_min === "number" && typeof book.age_max === "number" && book.age_min >= 0 && book.age_max >= book.age_min);
  return {
    ...counts,
    illustratedPages: pageGroups
      ? pageGroups.rows.reduce((total, row) => total + row.count, 0)
      : previous.illustratedPages ?? 0,
    printables, freePrintables, digitalBooks, safetySheets, menus,
    printablesLibrary: printableSheets ? shelfCardCount(printableSheets) : previous.printablesLibrary ?? 0,
    ageMin: ranges.length ? Math.min(...ranges.map((book) => book.age_min)) : null,
    ageMax: ranges.length ? Math.min(13, Math.max(...ranges.map((book) => book.age_max))) : null,
  };
}

// Public catalog totals. Only published counts and public facets leave the server.
//
// The totals are read from the whole catalogue, so they are kept as a snapshot:
// a recent one is answered as it is, and the last good one is answered instead
// of an error, so no page loses its book counts to a slow read.
export default async function (req: Request): Promise<Response> {
  const base44 = createClientFromRequest(req);
  const snapshot = await readCatalogSnapshot(base44, SNAPSHOT_KEY);
  if (snapshot && snapshot.ageMs < SNAPSHOT_FRESH_MS) {
    return Response.json({ ...snapshot.payload, cached: true }, { headers: NO_STORE });
  }
  try {
    const payload = await computeCounts(base44, snapshot?.payload || {});
    await saveCatalogSnapshot(base44, SNAPSHOT_KEY, payload);
    return Response.json(payload, { headers: NO_STORE });
  } catch (error) {
    console.error("getCatalogCounts failed", error);
    if (snapshot) return Response.json({ ...snapshot.payload, stale: true }, { headers: NO_STORE });
    return internalError(error, "getCatalogCounts");
  }
}