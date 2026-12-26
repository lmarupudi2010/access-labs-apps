import { base44 } from "@/api/base44Client";
import { reviewSummary } from "@/lib/reviewStats";
import { booksInSeries } from "@/lib/seriesCounts";
import { recallLastGood, rememberLastGood } from "@/lib/lastGood";

// ─────────────────────────────────────────────────────────────────────────────
// THE one definition of every visitor-facing count.
//
// Each count has exactly one formatter exported here, and every page renders
// that formatter — never a number, a concatenation or a cached copy of its own:
//
//   books            all published Book records
//   stories          published children's storybooks; adult novels are not counted
//   collections      published Bundle/Collection records
//   coloringBooks    Coloring Book plus Activity/Workbook records
//   activityBooks    Activity/Workbook records on their own
//   nonFiction       Non-Fiction records
//   types            published books counted by their own bookType
//   freeBooks        published Book records with isFree true
//   series           distinct series referenced by published books
//   illustratedPages the page records of published books
//   printables       the free printables library: every published Printable the
//                    free printables page lists (guide, worksheets and the
//                    complete book each keep a card), and the one figure every
//                    page quotes
//   safetySheets     published SafetyPrintable records
//   digitalProducts  every published DigitalProduct, the same set the shop lists
//   publishedBooks   every published Book record, read-along or not
//   seriesCount()    published Book records whose series is that series
//
// Integers are exact and grouped (3,478): no rounding, no abbreviation, no "+".
// A count that has not loaded yet formats as "" — a blank is honest, a false 0
// is not.
// ─────────────────────────────────────────────────────────────────────────────

// The visitor-facing label for each count. One list, used by the home page band
// and the Shop's four-pillar hero, so the same figure is never called two
// different things on two pages.
export const COUNT_LABELS = {
  // Worded exactly as the home page's own count sentence words it, so the two
  // pages call the same figure the same thing.
  stories: "Original illustrated stories",
  pages: "Illustrated story pages",
  safety: "Safety sheets",
  menus: "Age-banded menus",
  printables: "Printables",
};

function whole(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

const grouped = (n) => n.toLocaleString("en-US");
const plural = (n, one, many) => `${grouped(n)} ${n === 1 ? one : many}`;

export function showCount(value) {
  const n = whole(value);
  return n === null ? "" : grouped(n);
}

export function storiesLabel(value) {
  const n = whole(value);
  return n === null ? "" : `${plural(n, "original illustrated story", "original illustrated stories")}`;
}

export function storiesShort(value) {
  const n = whole(value);
  return n === null ? "" : plural(n, "original story", "original stories");
}

export function storiesReadAlongLabel(value) {
  const n = whole(value);
  return n === null ? "" : plural(n, "read-along story", "read-along stories");
}

export function illustratedPagesLabel(value) {
  const n = whole(value);
  return n === null ? "" : plural(n, "illustrated page", "illustrated pages");
}

export function printablesLabel(value) {
  const n = whole(value);
  return n === null ? "" : plural(n, "printable", "printables");
}

export function safetySheetsLabel(value) {
  const n = whole(value);
  return n === null ? "" : plural(n, "safety sheet", "safety sheets");
}

export function digitalProductsLabel(value) {
  const n = whole(value);
  return n === null ? "" : plural(n, "digital product", "digital products");
}

export function booksLabel(value) {
  const n = whole(value);
  return n === null ? "" : plural(n, "book", "books");
}

export function publishedBooksLabel(value) {
  const n = whole(value);
  return n === null ? "" : `${grouped(n)} published ${n === 1 ? "book" : "books"}`;
}

export function seriesCountLabel(value) {
  const n = whole(value);
  return n === null ? "" : plural(n, "book", "books");
}

// Definition 6 — seriesCount(seriesId): the published Book records whose series
// is that series. One rule, in lib/seriesCounts, so a series card, the series
// page and the Amazing Me strip can never disagree.
export function seriesCount(series, publishedBooks) {
  return booksInSeries(series, publishedBooks).length;
}

// The live figures, read from getCatalogCounts. A key the server did not return
// stays null, so its page shows nothing rather than zero. The last good answer
// is kept on this device, so a failed request still shows the figures.
export async function fetchCatalogCounts() {
  try {
    const counts = await readCounts();
    rememberLastGood("catalogCounts", counts);
    return counts;
  } catch (error) {
    const lastGood = recallLastGood("catalogCounts");
    if (lastGood) return lastGood;
    throw error;
  }
}

async function readCounts() {
  const [response, reviews] = await Promise.all([
    base44.functions.invoke("getCatalogCounts"),
    base44.entities.Review.filter({ status: "approved" }, null, 200).catch(() => []),
  ]);
  const counts = (response && response.data) || {};
  const { average, count } = reviewSummary(reviews);

  return {
    books: whole(counts.books),
    collections: whole(counts.collections),
    freeBooks: whole(counts.freeBooks),
    series: whole(counts.series),
    seriesOptions: counts.seriesOptions || [],
    priceOptions: counts.priceOptions || [],
    types: counts.types || {},
    stories: whole(counts.stories),
    // The Read for Me editions on their own: published books whose record holds
    // a read-along edition. Never the story total, which claims something else.
    readAlongEditions: whole(counts.readAlongEditions),
    // The Stories tab's own total — storybooks and novels. Collections are separate.
    fiction: whole(counts.fiction),
    nonFiction: whole(counts.nonFiction),
    illustratedPages: whole(counts.illustratedPages),
    // The free printables page's own total, so a "free printables" line matches
    // that page. The combined shelf stays on printablesLibrary.
    printables: whole(counts.freePrintableShelf),
    freePrintableShelf: whole(counts.freePrintableShelf),
    safetySheets: whole(counts.safetySheets),
    digitalProducts: whole(counts.digitalProducts),
    coloringBooks: whole(counts.coloringBooks),
    activityBooks: whole(counts.activityBooks),
    digitalBooks: whole(counts.digitalBooks),
    publishedBooks: whole(counts.publishedBooks),
    freePrintables: whole(counts.freePrintables),
    // The sheets the free printables page lists, so the home strip quotes that page.
    printablesLibrary: whole(counts.printablesLibrary),
    menus: whole(counts.menus),
    // The ages the published stories cover — null when the catalogue is empty.
    ageMin: typeof counts.ageMin === "number" ? counts.ageMin : null,
    ageMax: typeof counts.ageMax === "number" ? counts.ageMax : null,
    rating: { average, count },
  };
}