import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";

// Live series counts. A series' size is the number of its published titles as
// the book records actually stand today — not the `books` id list captured when
// the series was created (which goes stale as new titles are published) and not
// a number typed into the page. The two sources are combined and de-duplicated,
// so only each published book's current series field determines membership.
export function withPublishedCounts(seriesRows, publishedBooks) {
  return (seriesRows || []).map((s) => ({
    ...s,
    publishedCount: booksInSeries(s, publishedBooks).length,
  }));
}

// Never inflate a published total with planned stories or bundle multipliers.
export function seriesStoryCount(series, bundles, publishedCount) {
  return publishedCount || 0;
}

// The same rule, for one series' page: every published book that belongs to it,
// linked either by its `series` field or by the series' own id list.
export function booksInSeries(series, publishedBooks) {
  if (!series) return [];
  const keys = [series.id, series.slug, series.name].filter(Boolean).map((key) => String(key).trim());
  return withoutArchivedDuplicates(publishedBooks).filter(
    (book) => book.isPublished === true && keys.includes(String(book.series || "").trim())
  );
}