import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { isArchivedDuplicate } from "@/lib/archivedDuplicates";
import { isRestrictedBook } from "@/lib/restrictedBooks";
import { buildSeriesRegistry } from "@/lib/seriesCatalog";
import { listCursor, listRows } from "@/lib/entityList";

// No story text, PDFs or narration. bookType is included so a Novel stays on
// the Fiction shelf and is not counted with the children's stories. This small
// metadata index preserves the existing age, theme, skill and recommendation
// shortcuts.
const FIELDS = ["id", "isPublished", "title", "slug", "author", "category", "bookType", "catalogNumber", "catalog_number", "catalogCategory", "catalog_category", "price", "isFree", "price_digital_usd", "price_digital_inr", "price_paper_usd", "price_paper_inr", "price_hardcover_usd", "hardcover_url", "series", "series_number", "sortOrder", "coverImageUrl", "created_date", "age_min", "age_max", "ageRange", "readingLevel", "reading_level", "themes", "theme_tags", "skill_tags", "readAlongEnabled", "readAlongUrl", "hasReadForMe", "hasReadToMyself", "pageCount", "coming_soon", "amazon_url", "kindle_url", "language", "hasSpanishEdition", "hindiPilot", "reading_time_minutes", "word_count", "description", "short_description", "long_description", "lesson_learned", "character_names", "vocabulary_words", "occasions"];
async function readIndex() {
  const books = [];
  // The archived copies stay published, so the index is where they are set
  // aside: only the canonical record of each title reaches a list, and the
  // copies' ids are kept so the grid's own server query can leave them out too.
  const archivedIds = [];
  let cursor;
  do {
    const page = await base44.entities.Book.filter({ isPublished: true }, {
      fields: FIELDS, sort: "sortOrder", limit: 500, ...(cursor ? { cursor } : {}),
    });
    listRows(page).forEach((book) => {
      if (isArchivedDuplicate(book)) archivedIds.push(book.id);
      else if (!isRestrictedBook(book)) books.push(book);
    });
    cursor = listCursor(page);
  } while (cursor);
  const seriesPage = await base44.entities.Series.list({ fields: ["id", "name", "slug"], limit: 500 });
  const seriesRows = listRows(seriesPage);
  // Series names that live only on the book join the same list the library uses,
  // so a series with no Series record is still a series.
  const seriesNames = buildSeriesRegistry(seriesRows || [], books);
  return { books, archivedIds, seriesNames };
}
export default function useLibraryIndex() {
  const client = useQueryClient();
  const result = useQuery({
    queryKey: ["libraryIndex"],
    queryFn: readIndex,
    // The catalogue subscription below refreshes this after a real change.
    // A zero stale time refetched every book, including its long description,
    // on each mount.
    staleTime: 5 * 60 * 1000,
  });
  useEffect(() => base44.entities.Book.subscribe(() => {
    ["libraryIndex", "libraryPage", "libraryCount"].forEach((key) => client.invalidateQueries({ queryKey: [key] }));
  }), [client]);
  return { books: result.data?.books || [], archivedIds: result.data?.archivedIds || [], seriesNames: result.data?.seriesNames || [], loading: result.isPending, error: result.error, retry: result.refetch };
}