import { STORIES_PER_VOLUME } from "@/lib/shopPricing";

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

// How many stories a series holds once every volume is published: the volume
// bundles it is sold in, times the 15 stories a volume holds. This is the figure
// the series page states, and the series card and the book page quote the same
// one, so the three can never disagree. A series with no volume bundles holds
// only what it has published.
export function seriesStoryCount(series, bundles, publishedCount) {
  const name = String(series?.name || "").trim();
  const volumes = (bundles || []).filter(
    (p) =>
      p.category === "Book Collection" &&
      Array.isArray(p.unlock_volumes) &&
      p.unlock_volumes.length > 0 &&
      name &&
      typeof p.title === "string" &&
      p.title.startsWith(`${name} `)
  ).length;
  const total = volumes * STORIES_PER_VOLUME;
  return total > (publishedCount || 0) ? total : publishedCount || 0;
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