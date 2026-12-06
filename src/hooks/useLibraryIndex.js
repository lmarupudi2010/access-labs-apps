import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { isArchivedDuplicate } from "@/lib/archivedDuplicates";

// No story text, PDFs or narration. This small metadata index preserves the
// existing age/theme/skill/standard combinations and recommendation shortcuts.
// bookType is required: the Fiction tab matches Storybook and Bundle/Collection
// through it. Leaving it off made every story fail that match, so
// /books?format=fiction listed 0 books while the tab still quoted the catalogue.
const FIELDS = ["id", "isPublished", "title", "slug", "author", "category", "bookType", "price", "isFree", "series", "coverImageUrl", "created_date", "age_min", "age_max", "ageRange", "readingLevel", "reading_level", "themes", "theme_tags", "skill_tags", "readAlongEnabled", "amazon_url", "kindle_url", "language", "hasSpanishEdition", "hindiPilot", "reading_time_minutes", "description", "short_description", "long_description", "lesson_learned", "character_names", "vocabulary_words", "occasions"];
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
    page.items.forEach((book) => {
      if (isArchivedDuplicate(book)) archivedIds.push(book.id);
      else books.push(book);
    });
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  const { items: seriesNames } = await base44.entities.Series.list({ fields: ["id", "name", "slug"], limit: 500 });
  return { books, archivedIds, seriesNames };
}
export default function useLibraryIndex() {
  const client = useQueryClient();
  const result = useQuery({ queryKey: ["libraryIndex"], queryFn: readIndex, staleTime: 0 });
  useEffect(() => base44.entities.Book.subscribe(() => {
    ["libraryIndex", "libraryPage", "libraryCount"].forEach((key) => client.invalidateQueries({ queryKey: [key] }));
  }), [client]);
  return { books: result.data?.books || [], archivedIds: result.data?.archivedIds || [], seriesNames: result.data?.seriesNames || [], loading: result.isPending, error: result.error, retry: result.refetch };
}