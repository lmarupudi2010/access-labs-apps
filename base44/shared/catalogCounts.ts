// Authoritative catalog definitions. Counts query current records, never reader
// pages, featured covers, saved Series.books lists or advertised bundle sizes.
export const PUBLISHED_BOOKS = { isPublished: true };
export const STORY_BOOKS = { ...PUBLISHED_BOOKS, category: { $nin: ["Book Collection", "Coloring Book"] } };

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
  const [books, stories, collections, coloringBooks, freeBooks, digitalProducts] = await Promise.all([
    Book.count(PUBLISHED_BOOKS),
    Book.count(STORY_BOOKS),
    Book.count({ ...PUBLISHED_BOOKS, category: "Book Collection" }),
    Book.count({ ...PUBLISHED_BOOKS, category: "Coloring Book" }),
    Book.count({ ...PUBLISHED_BOOKS, isFree: true }),
    Product.count({ isPublished: true, isFree: false, category: { $nin: ["Bundle", "Book Collection"] } }),
  ]);
  // Book has field-level access rules, so aggregate/distinct is unavailable.
  // Paginate only public metadata to build the two catalog facets instead.
  const [metadata, seriesRecords] = await Promise.all([
    readPages(Book, PUBLISHED_BOOKS, ["id", "category", "series", "price", "isFree", "age_min", "age_max"]),
    readPages(base44.entities.Series, {}, ["id", "name", "slug"]),
  ]);
  const aliases = new Map();
  for (const record of seriesRecords) {
    const value = String(record.slug || record.name || record.id).trim();
    const entry = { value, label: record.name || value, aliases: [record.id, record.slug, record.name].filter(Boolean) };
    for (const alias of entry.aliases) aliases.set(String(alias).trim(), entry);
  }
  const groupedSeries = new Map();
  const prices = new Set();
  const categories = {};
  for (const book of metadata) {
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
  return { counts: { books, publishedBooks: books, stories, collections, coloringBooks, freeBooks, digitalProducts, series: seriesOptions.length, seriesOptions, priceOptions, categories }, metadata };
}