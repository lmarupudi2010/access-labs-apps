import { withoutArchivedDuplicates } from "./archivedDuplicates.ts";
import { listCursor, listRows } from "./entityList.ts";
import { isAdultNovel } from "./adultNovel.ts";

// Authoritative catalog definitions. Counts query current records, never reader
// pages, featured covers, saved Series.books lists or advertised bundle sizes.
export const PUBLISHED_BOOKS = { isPublished: true };
// Every count below is decided by the book's own `bookType`, never by its
// category. The story total is storybooks and novels. A collection has its own
// total, so it is not counted again as a story. Coloring Book and
// Activity/Workbook are printable books, not stories, so no story total counts
// them; they share the one coloring-and-activity total instead. Non-Fiction is
// the factual shelf on its own. Novel stays in the story total and off the
// picture-book shelf. Adult novels stay off the children's totals.
export const STORY_TYPES = ["Storybook"];
export const PRINTABLE_TYPES = ["Coloring Book", "Activity/Workbook"];
export const NON_FICTION_TYPE = "Non-Fiction";
export const STORY_BOOKS = { ...PUBLISHED_BOOKS, bookType: { $in: STORY_TYPES } };

async function readPages(entity, query, fields) {
  const records = [];
  let cursor;
  do {
    const page = await entity.filter(query, { limit: 500, fields, ...(cursor ? { cursor } : {}) });
    records.push(...listRows(page));
    cursor = listCursor(page);
  } while (cursor);
  return records;
}

export async function readCatalogCounts(base44) {
  const Book = base44.entities.Book;
  const Product = base44.entities.DigitalProduct;
  // The same set the digital shop lists: every published product, free or paid,
  // including bundles and collections. Unpublished records stay off the count.
  const digitalProducts = await Product.count({ isPublished: true });
  // Book has field-level access rules, so aggregate/distinct is unavailable.
  // Paginate only public metadata to build the totals and the two catalog
  // facets instead.
  const [metadata, seriesRecords] = await Promise.all([
    readPages(Book, PUBLISHED_BOOKS, ["id", "slug", "title", "category", "bookType", "series", "price", "isFree", "age_min", "age_max", "ageRange", "readAlongUrl", "hasReadForMe"]),
    readPages(base44.entities.Series, {}, ["id", "name", "slug"]),
  ]);
  // An archived copy is published but is not a book of its own, so no total and
  // no facet counts it — the canonical record is the one counted.
  const canonical = withoutArchivedDuplicates(metadata).filter((book) => !isAdultNovel(book));
  const books = canonical.length;
  const ofType = (type) => canonical.filter((book) => book.bookType === type).length;
  const collections = ofType("Bundle/Collection");
  // Coloring books and activity workbooks share the one printable total.
  const coloringBooks = canonical.filter((book) => PRINTABLE_TYPES.includes(book.bookType)).length;
  const activityBooks = ofType("Activity/Workbook");
  // The story shelf, counted once: the library's Fiction tab, every "stories"
  // figure and the read-along total all read this one number.
  const stories = canonical.filter((book) => STORY_TYPES.includes(book.bookType)).length;
  const fiction = stories;
  const nonFiction = ofType(NON_FICTION_TYPE);
  const freeBooks = canonical.filter((book) => book.isFree === true).length;
  // The Read for Me editions: published books whose record carries a read-along
  // edition of its own. Never the whole story total, which is a different claim.
  // On a paid book the edition address is hidden from ordinary reads, so the
  // public hasReadForMe flag counts it too.
  const readAlongEditions = canonical.filter(
    (book) => book.hasReadForMe === true || String(book.readAlongUrl || "").trim()
  ).length;
  const aliases = new Map();
  for (const record of seriesRecords) {
    const value = String(record.slug || record.name || record.id).trim();
    const entry = { value, label: record.name || value, aliases: [record.id, record.slug, record.name].filter(Boolean) };
    for (const alias of entry.aliases) aliases.set(String(alias).trim(), entry);
  }
  const groupedSeries = new Map();
  const prices = new Set();
  const types = {};
  for (const book of canonical) {
    types[book.bookType || "Other"] = (types[book.bookType || "Other"] || 0) + 1;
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
  return { counts: { books, publishedBooks: books, stories, fiction, nonFiction, collections, coloringBooks, activityBooks, freeBooks, readAlongEditions, digitalProducts, series: seriesOptions.length, seriesOptions, priceOptions, types }, metadata };
}