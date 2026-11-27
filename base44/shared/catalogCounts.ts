import { withoutArchivedDuplicates } from "./archivedDuplicates.ts";

// Authoritative catalog definitions. Counts query current records, never reader
// pages, featured covers, saved Series.books lists or advertised bundle sizes.
export const PUBLISHED_BOOKS = { isPublished: true };
// Non-fiction and guides are books, but they are not read-along stories, so no
// story total, shelf or read-along count includes them.
const STORY_EXCLUDED = ["Book Collection", "Coloring Book", "Non-Fiction", "Guide"];
export const STORY_BOOKS = { ...PUBLISHED_BOOKS, category: { $nin: STORY_EXCLUDED } };
// The library's Fiction tab lists every story the catalogue holds — picture
// books, chapter books, titles filed as Fiction and story collections — so the
// home page quotes exactly the set that tab counts.
const FICTION_CATEGORIES = ["Picture Book", "Chapter Book", "Fiction", "Book Collection"];

async function readPages(entity, query, fields) {
  const records = [];
  let cursor;
  do {
    const page = await entity.filter(query, { limit: 500, fields, ...(cursor ? { cursor } : {}) });
    records.push(...page.items);
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return records;
}

export async function readCatalogCounts(base44) {
  const Book = base44.entities.Book;
  const Product = base44.entities.DigitalProduct;
  const digitalProducts = await Product.count({ isPublished: true, isFree: false, category: { $nin: ["Bundle", "Book Collection"] } });
  // Book has field-level access rules, so aggregate/distinct is unavailable.
  // Paginate only public metadata to build the totals and the two catalog
  // facets instead.
  const [metadata, seriesRecords] = await Promise.all([
    readPages(Book, PUBLISHED_BOOKS, ["id", "slug", "category", "series", "price", "isFree", "age_min", "age_max"]),
    readPages(base44.entities.Series, {}, ["id", "name", "slug"]),
  ]);
  // An archived copy is published but is not a book of its own, so no total and
  // no facet counts it — the canonical record is the one counted.
  const canonical = withoutArchivedDuplicates(metadata);
  const books = canonical.length;
  const stories = canonical.filter((book) => !STORY_EXCLUDED.includes(book.category)).length;
  const collections = canonical.filter((book) => book.category === "Book Collection").length;
  const coloringBooks = canonical.filter((book) => book.category === "Coloring Book").length;
  // The two genre views, counted as the library's own tabs count them, so a chip
  // and the page it opens always show the same figure.
  const fiction = canonical.filter((book) => FICTION_CATEGORIES.includes(book.category)).length;
  const nonFiction = canonical.filter((book) => book.category === "Non-Fiction").length;
  const freeBooks = canonical.filter((book) => book.isFree === true).length;
  const aliases = new Map();
  for (const record of seriesRecords) {
    const value = String(record.slug || record.name || record.id).trim();
    const entry = { value, label: record.name || value, aliases: [record.id, record.slug, record.name].filter(Boolean) };
    for (const alias of entry.aliases) aliases.set(String(alias).trim(), entry);
  }
  const groupedSeries = new Map();
  const prices = new Set();
  const categories = {};
  for (const book of canonical) {
    categories[book.category || "Other"] = (categories[book.category || "Other"] || 0) + 1;
    const raw = String(book.series || "").trim();
    if (raw) {
      const entry = aliases.get(raw) || { value: raw, label: raw, aliases: [raw] };
      const group = groupedSeries.get(entry.value) || { ...entry, count: 0 };
      group.count += 1;
      groupedSeries.set(entry.value, group);
    }
    if (book.isFree !== true && typeof book.price === "number" && Number.isFinite(book.price) && book.price > 0) prices.add(book.price);
  }
  const seriesOptions = [...groupedSeries.values()].sort((a, b) => a.label.localeCompare(b.label));
  const priceOptions = [
    ...(freeBooks > 0 ? [{ id: "free", label: "Free" }] : []),
    ...[...prices].sort((a, b) => a - b).map((price) => ({ id: `price-${price.toFixed(2)}`, label: `$${price.toFixed(2)}` })),
  ];
  return { counts: { books, publishedBooks: books, stories, fiction, nonFiction, collections, coloringBooks, freeBooks, digitalProducts, series: seriesOptions.length, seriesOptions, priceOptions, categories }, metadata };
}