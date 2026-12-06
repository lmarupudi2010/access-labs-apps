import { base44 } from "@/api/base44Client";
import { sortSeriesBooks } from "@/lib/bookFilters";
import { ARCHIVED_DUPLICATE_SUFFIX } from "@/lib/archivedDuplicates";
import { booksInReaderBand } from "@/lib/seriesCatalog";

// Query this series, never a truncated page of the entire book catalog.
export async function loadSeriesBooks(series, cursor) {
  const query = {
    isPublished: true,
    series: { $in: [...new Set([series.id, series.slug, series.name].filter(Boolean))] },
    $or: [
      { slug: { $exists: false } },
      { slug: null },
      { slug: { $regex: `^(?!.*${ARCHIVED_DUPLICATE_SUFFIX}$)` } },
    ],
  };
  const [page, total] = await Promise.all([
    base44.entities.Book.filter(query, { sort: "series_number", limit: 50, cursor }),
    base44.entities.Book.count(query),
  ]);
  return {
    books: sortSeriesBooks(page.items),
    total,
    nextCursor: page.has_more ? page.next_cursor : null,
  };
}

// Every book in the series, not the first page of fifty. The age filter on the
// series page can only be trusted once the whole series is in hand.
export async function loadAllSeriesBooks(series) {
  const books = [];
  const seen = new Set();
  let cursor = null;
  do {
    if (cursor) {
      if (seen.has(cursor)) break;
      seen.add(cursor);
    }
    const page = await loadSeriesBooks(series, cursor);
    books.push(...page.books);
    cursor = page.books.length ? page.nextCursor : null;
  } while (cursor);
  const sorted = sortSeriesBooks(books);
  // Amazing Me and Maybe Box keep only the selected child's band.
  const visible = await booksInReaderBand(series, sorted);
  return { books: visible, total: visible.length };
}
