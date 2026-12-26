import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';
import { internalError } from "../../shared/internalError.ts";
import { readCatalogCounts } from "../../shared/catalogCounts.ts";
import { readCatalogSnapshot, saveCatalogSnapshot, SNAPSHOT_FRESH_MS } from "../../shared/catalogSnapshot.ts";
import { countFreeShelfCards, countShelfCards } from "../../shared/printableShelf.ts";
import { availableIds } from "../../shared/protectedDownload.ts";
import { listCursor, listRows } from "../../shared/entityList.ts";

const SNAPSHOT_KEY = "catalogCounts";
const NO_STORE = { "Cache-Control": "no-store" };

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
  const [printables, freePrintables, digitalBooks, safetySheets, menus, printableShelf, pageGroups] = await Promise.all([
    settle(Product.count({ isPublished: true, category: "Printable" }), previous.printables ?? null),
    settle(Product.count({ isPublished: true, category: "Printable", isFree: true }), previous.freePrintables ?? null),
    settle(Product.count({ isPublished: true, category: { $in: ["eBook", "Book Collection"] } }), previous.digitalBooks ?? null),
    settle(base44.entities.SafetyPrintable.count({ status: "published" }), previous.safetySheets ?? null),
    settle(base44.entities.WeeklyMenu.count({ isPublished: true }), previous.menus ?? null),
    // What the Free Samples and Paid Printables pages themselves list: a
    // published shelf card with a file, in one of the printables columns. Read to
    // the last page, so the total is the whole set at any size.
    settle((async () => {
      // The ids the download gate itself reports as having a file, so the figure
      // counts exactly the cards those pages can open. A busy moment can leave
      // that read short, so it is tried twice and an empty answer is treated as
      // a failed read, never as "nothing has a file": the figure then keeps the
      // last good value instead of dropping to zero.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const withFile = new Set(await availableIds(base44, "printable"));
          const sheets = [];
          let cursor;
          do {
            const page = await base44.asServiceRole.entities.Printable.filter(
              { isPublished: true, show_on_printables_shelf: true },
              {
                limit: 500,
                fields: ["id", "title", "slug", "category", "related_book", "show_on_printables_shelf"],
                ...(cursor ? { cursor } : {}),
              }
            );
            sheets.push(...listRows(page));
            cursor = listCursor(page);
          } while (cursor);
          if (withFile.size > 0) {
            const counted = countShelfCards(sheets, withFile);
            const freeCounted = countFreeShelfCards(sheets, withFile);
            console.log("getCatalogCounts printables shelf", { sheets: sheets.length, withFile: withFile.size, counted, freeCounted });
            return { counted, freeCounted };
          }
          console.error("getCatalogCounts printables shelf read returned no files", { attempt, sheets: sheets.length });
        } catch (error) {
          console.error("getCatalogCounts printables shelf read failed", error);
        }
      }
      return null;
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
    // The two printables shelves together: the same cards those pages show.
    printablesLibrary:
      typeof printableShelf?.counted === "number"
        ? printableShelf.counted
        : typeof printableShelf === "number"
          ? printableShelf
          : previous.printablesLibrary ?? 0,
    freePrintableShelf:
      typeof printableShelf?.freeCounted === "number" ? printableShelf.freeCounted : previous.freePrintableShelf ?? 0,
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