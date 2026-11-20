import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

// No story text, PDFs or narration. This small metadata index preserves the
// existing age/theme/skill/standard combinations and recommendation shortcuts.
const FIELDS = ["id", "isPublished", "title", "slug", "author", "category", "price", "isFree", "series", "coverImageUrl", "created_date", "age_min", "age_max", "ageRange", "readingLevel", "reading_level", "themes", "theme_tags", "skill_tags", "readAlongEnabled", "amazon_url", "kindle_url", "language", "hasSpanishEdition", "hindiPilot", "reading_time_minutes", "description", "short_description", "long_description", "lesson_learned", "character_names", "vocabulary_words", "occasions"];
async function readIndex() {
  const books = [];
  let cursor;
  do {
    const page = await base44.entities.Book.filter({ isPublished: true }, {
      fields: FIELDS, sort: "sortOrder", limit: 500, ...(cursor ? { cursor } : {}),
    });
    books.push(...page.items);
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  const { items: seriesNames } = await base44.entities.Series.list({ fields: ["id", "name", "slug"], limit: 500 });
  return { books, seriesNames };
}
export default function useLibraryIndex() {
  const client = useQueryClient();
  const result = useQuery({ queryKey: ["libraryIndex"], queryFn: readIndex, staleTime: 0 });
  useEffect(() => base44.entities.Book.subscribe(() => {
    ["libraryIndex", "libraryPage", "libraryCount"].forEach((key) => client.invalidateQueries({ queryKey: [key] }));
  }), [client]);
  return { books: result.data?.books || [], seriesNames: result.data?.seriesNames || [], loading: result.isPending, error: result.error, retry: result.refetch };
}