// Live series counts. A series' size is the number of its published titles as
// the book records actually stand today — not the `books` id list captured when
// the series was created (which goes stale as new titles are published) and not
// a number typed into the page. The two sources are combined and de-duplicated,
// so a title counts once whether it is linked by its `series` field or by id.
export function withPublishedCounts(seriesRows, publishedBooks) {
  return (seriesRows || []).map((s) => ({
    ...s,
    publishedCount: booksInSeries(s, publishedBooks).length,
  }));
}

// The same rule, for one series' page: every published book that belongs to it,
// linked either by its `series` field or by the series' own id list.
export function booksInSeries(series, publishedBooks) {
  if (!series) return [];
  const linked = new Set(Array.isArray(series.books) ? series.books : []);
  return (publishedBooks || []).filter(
    (b) => (b.series && (b.series === series.id || b.series === series.slug)) || linked.has(b.id)
  );
}