import { base44 } from "@/api/base44Client";
import { booksInSeries } from "@/lib/seriesCounts";

// A URL slug for a series name that has no Series record of its own.
// Apostrophes are dropped so "Bunny's Calm Corner" stays bunnys-calm-corner.
export function seriesSlug(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u2018\u2019']/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Every Series record, past the first page. The series list used to stop early.
export async function listEverySeries() {
  const rows = [];
  const seen = new Set();
  let cursor;
  do {
    if (cursor) {
      if (seen.has(cursor)) break;
      seen.add(cursor);
    }
    const page = await base44.entities.Series.list({
      fields: ["id", "name", "slug", "description", "cover_image", "order", "books"],
      sort: "order",
      limit: 100,
      ...(cursor ? { cursor } : {}),
    });
    const items = Array.isArray(page) ? page : page.items || [];
    rows.push(...items);
    cursor = !Array.isArray(page) && page.has_more ? page.next_cursor : null;
  } while (cursor);
  return rows;
}

// Every published book the series counts need. A single filter call stops at
// 500, which hid two series and cut Amazing Me from 205 books to 145.
export async function listEveryPublishedBook(fields) {
  const books = [];
  const seen = new Set();
  let cursor;
  do {
    if (cursor) {
      if (seen.has(cursor)) break;
      seen.add(cursor);
    }
    const page = await base44.entities.Book.filter({ isPublished: true }, {
      fields,
      sort: "sortOrder",
      limit: 500,
      ...(cursor ? { cursor } : {}),
    });
    books.push(...(page.items || []));
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return books;
}

// A series whose record carries the owner's own hand-kept book list is counted
// from that list, exactly as the record says — never from a sweep of every book
// whose series field points here, even when the list is shorter. The list stays
// the source of truth until the owner updates it.
const RECORD_LIST_SERIES = new Set(["amazing-me"]);

function countForSeries(series, published) {
  const slug = String(series.slug || seriesSlug(series.name || "")).trim();
  const ownList = Array.isArray(series.books) ? series.books.filter(Boolean) : [];
  if (RECORD_LIST_SERIES.has(slug) && ownList.length) {
    const publishedIds = new Set(published.map((book) => book.id));
    return ownList.filter((id) => publishedIds.has(id)).length;
  }
  return booksInSeries(series, published).length;
}

// One record per series the catalog actually holds: the Series records, plus a
// record for every series name written on a book that has no Series record.
export function buildSeriesRegistry(seriesRows, books) {
  // The catalog query is already limited to published books. A row that omits
  // the flag still counts; a row that says it is unpublished does not.
  const published = (books || []).map((book) =>
    book.isPublished === undefined ? { ...book, isPublished: true } : book
  );
  // Drop the series record's stored book-id list. It is a snapshot and undercounts
  // (Amazing Me's list is a fraction of the books whose series field names it).
  const records = (seriesRows || []).map((series) => {
    const rest = { ...(series || {}) };
    delete rest.books;
    return { ...rest, publishedCount: 0 };
  });
  const byKey = new Map();
  records.forEach((series) => {
    [series.id, series.slug, series.name].filter(Boolean).forEach((key) => {
      byKey.set(String(key).trim(), series);
    });
  });
  const extras = new Map();
  for (const book of published) {
    const raw = String(book.series || "").trim();
    if (!raw || byKey.has(raw)) continue;
    if (!extras.has(raw)) {
      const slug = seriesSlug(raw);
      extras.set(raw, {
        id: slug,
        name: raw,
        slug,
        description: "",
        cover_image: book.coverImageUrl || "",
        order: null,
        publishedCount: 0,
      });
    } else if (!extras.get(raw).cover_image && book.coverImageUrl) {
      extras.get(raw).cover_image = book.coverImageUrl;
    }
  }
  const listed = [];
  const seen = new Set();
  records.forEach((series) => {
    if (seen.has(series)) return;
    seen.add(series);
    series.publishedCount = countForSeries(series, published);
    if (series.publishedCount > 0) listed.push(series);
  });
  extras.forEach((series) => {
    series.publishedCount = booksInSeries(series, published).length;
    if (series.publishedCount > 0 && !listed.some((row) => row.slug === series.slug)) {
      listed.push(series);
    }
  });
  listed.sort((a, b) => {
    const ao = Number.isFinite(Number(a.order)) ? Number(a.order) : 10000;
    const bo = Number.isFinite(Number(b.order)) ? Number(b.order) : 10000;
    if (ao !== bo) return ao - bo;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
  return listed;
}

export async function loadSeriesRegistry() {
  const [rows, books] = await Promise.all([
    listEverySeries(),
    listEveryPublishedBook(["id", "isPublished", "series", "slug", "coverImageUrl"]),
  ]);
  return buildSeriesRegistry(rows, books);
}

// The series page for a name that was never given its own Series record.
export async function findSeries(slug) {
  const raw = String(slug || "").trim();
  const bySlug = await base44.entities.Series.filter({ slug: raw }, null, 1).catch(() => []);
  if (bySlug && bySlug[0]) return bySlug[0];
  const byId = await base44.entities.Series.get(raw).catch(() => null);
  if (byId && byId.id) return byId;
  const registry = await loadSeriesRegistry();
  return registry.find((series) => series.slug === raw || series.slug === seriesSlug(raw)) || null;
}