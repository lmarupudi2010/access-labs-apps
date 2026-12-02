import { base44 } from "@/api/base44Client";
import { sortSeriesBooks } from "@/lib/bookFilters";
import { ARCHIVED_DUPLICATE_SUFFIX } from "@/lib/archivedDuplicates";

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