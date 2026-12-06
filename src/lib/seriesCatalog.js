import { base44 } from "@/api/base44Client";
import { bandForLowestAge } from "@/lib/ageBands";
import { booksInSeries } from "@/lib/seriesCounts";
import { getActiveProfileId, listProfiles } from "@/lib/readerProfiles";

// These series span several ages. A selected child sees only the books in that
// child's own band, not the whole series.
const READER_BAND_SLUGS = new Set(["amazing-me", "maybe-box"]);
const READER_BOOK_BANDS = ["0-2", "3-5", "6-8", "9-12", "13+"];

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
      fields: ["id", "name", "slug", "description", "cover_image", "order"],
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

// Younger readers do not see a series written for an older band. Same band and
// every band below it stay. "above" is the band past 9–12.
const SERIES_AGE_BANDS = ["3-5", "6-8", "9-12", "above"];
const SERIES_AGE_LABELS = {
  "0-2": "Ages 0–2",
  "3-5": "Ages 3–5",
  "6-8": "Ages 6–8",
  "9-12": "Ages 9–12",
  "13+": "Ages 13+",
  above: "Ages 13+",
};

export function seriesAgeLabel(band) {
  return SERIES_AGE_LABELS[band] || "";
}

function seriesBandRank(value) {
  // Child profiles store "Ages 3–5". Settings stores "3-5". Both become one key.
  const compact = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[–—]/g, "-")
    .replace(/^ages/, "")
    .replace(/^age/, "");
  if (!compact) return null;
  if (compact === "above" || compact === "13+" || compact === "13" || compact === "teens") {
    return SERIES_AGE_BANDS.indexOf("above");
  }
  if (compact === "0-2") return -1;
  const index = SERIES_AGE_BANDS.indexOf(compact);
  return index === -1 ? null : index;
}

function bandForAge(age) {
  const n = Number(age);
  if (!Number.isFinite(n) || n < 3) return null;
  if (n <= 5) return "3-5";
  if (n <= 8) return "6-8";
  if (n <= 12) return "9-12";
  return "above";
}

function seriesAgeBand(series, published) {
  let lowest = Infinity;
  booksInSeries(series, published).forEach((book) => {
    const age = Number(book.age_min);
    if (Number.isFinite(age) && age < lowest) lowest = age;
  });
  return bandForAge(lowest);
}

// Drop series aimed above the child's band. The same band and every younger
// band stay. No band at all means the full list, and a series with no age stays.
export function filterSeriesForReader(seriesList, readerAgeGroup) {
  const readerRank = seriesBandRank(readerAgeGroup);
  if (readerRank === null) return seriesList || [];
  return (seriesList || []).filter((series) => {
    // Amazing Me and Maybe Box stay on the list for every reader. Their books
    // are still limited to the child's own band.
    if (isReaderBandSeries(series)) return true;
    const rank = seriesBandRank(series.ageBand);
    if (rank === null) return true;
    return rank <= readerRank;
  });
}

export function isReaderBandSeries(series) {
  const keys = [series?.slug, series?.name, series?.id].filter(Boolean);
  return keys.some((key) => READER_BAND_SLUGS.has(seriesSlug(key)));
}

// Blank when no child and no parent age is set, so the full series stays.
export function readerBookBand(ageGroup) {
  const rank = seriesBandRank(ageGroup);
  if (rank === null) return null;
  return READER_BOOK_BANDS[rank + 1] || null;
}

// Keep every book when no reader band is set. Otherwise keep the one band.
export function filterBooksForReaderBand(series, books, ageGroup) {
  if (!isReaderBandSeries(series)) return books || [];
  const band = readerBookBand(ageGroup);
  if (!band) return books || [];
  return (books || []).filter((book) => bandForLowestAge(book) === band);
}

export async function booksInReaderBand(series, books) {
  return filterBooksForReaderBand(series, books, await readerAgeGroup());
}

function applyReaderBandSplit(seriesList, books, ageGroup) {
  const band = readerBookBand(ageGroup);
  if (!band) return seriesList || [];
  const published = (books || []).map((book) =>
    book.isPublished === undefined ? { ...book, isPublished: true } : book
  );
  return (seriesList || []).flatMap((series) => {
    if (!isReaderBandSeries(series)) return [series];
    const count = filterBooksForReaderBand(
      series,
      booksInSeries(series, published),
      ageGroup
    ).length;
    return [{ ...series, publishedCount: count, readerBookBand: band, ageBand: band }];
  });
}

// The selected child's band, then the parent's Settings age group. A stored
// child id only counts when it is still one of this parent's profiles.
async function readerAgeGroup() {
  const user = await base44.auth.me().catch(() => null);
  if (!user || !user.id) return "";
  const selectedId = getActiveProfileId();
  const [profiles, parentRows] = await Promise.all([
    selectedId ? listProfiles().catch(() => []) : Promise.resolve([]),
    base44.entities.UserProfile.filter({ userId: user.id }, null, 1).catch(() => []),
  ]);
  const child = selectedId
    ? (profiles || []).find((profile) => profile.id === selectedId)
    : null;
  if (child && String(child.ageBand || "").trim()) return child.ageBand;
  const parent = Array.isArray(parentRows) ? parentRows[0] : null;
  return (parent && parent.ageGroup) || "";
}

// One record per series the catalog actually holds: the Series records, plus a
// record for every series name written on a book that has no Series record.
export function buildSeriesRegistry(seriesRows, books) {
  // The catalog query is already limited to published books. A row that omits
  // the flag still counts; a row that says it is unpublished does not.
  const published = (books || []).map((book) =>
    book.isPublished === undefined ? { ...book, isPublished: true } : book
  );
  const records = (seriesRows || []).map((series) => ({ ...series, publishedCount: 0 }));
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
    series.publishedCount = booksInSeries(series, published).length;
    series.ageBand = seriesAgeBand(series, published);
    if (series.publishedCount > 0) listed.push(series);
  });
  extras.forEach((series) => {
    series.publishedCount = booksInSeries(series, published).length;
    series.ageBand = seriesAgeBand(series, published);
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
  const [rows, books, ageGroup] = await Promise.all([
    listEverySeries(),
    listEveryPublishedBook([
      "id",
      "isPublished",
      "series",
      "slug",
      "coverImageUrl",
      "age_min",
      "age_max",
      "ageRange",
      "age_band",
    ]),
    readerAgeGroup(),
  ]);
  return applyReaderBandSplit(filterSeriesForReader(buildSeriesRegistry(rows, books), ageGroup), books, ageGroup);
}

// The series page only opens a series the reader is allowed to see. A direct
// address for an older series is the same as a series that does not exist.
export async function findSeries(slug) {
  const raw = String(slug || "").trim();
  const registry = await loadSeriesRegistry();
  return (
    registry.find(
      (series) => series.id === raw || series.slug === raw || series.slug === seriesSlug(raw)
    ) || null
  );
}