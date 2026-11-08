// Live series counts. The number of titles in a series is counted from the
// published book records themselves — not from the series' own `books` id list,
// which only holds the ids that were attached when the series was created and
// goes stale as new titles are published.
export function withPublishedCounts(seriesRows, publishedBooks) {
  const bySeries = new Map();
  for (const book of publishedBooks || []) {
    const key = book?.series;
    if (!key) continue;
    bySeries.set(key, (bySeries.get(key) || 0) + 1);
  }
  return (seriesRows || []).map((s) => ({
    ...s,
    publishedCount: (bySeries.get(s.id) || 0) + (s.slug ? bySeries.get(s.slug) || 0 : 0),
  }));
}