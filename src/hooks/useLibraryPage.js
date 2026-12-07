import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

const CARD_FIELDS = ["id", "title", "slug", "author", "category", "price", "isFree", "price_digital_inr", "price_paper_usd", "price_paper_inr", "coverImageUrl", "amazon_url", "kindle_url", "readAlongEnabled", "readAlongUrl", "reading_level", "level_source", "age_min", "age_max", "ageRange", "reading_time_minutes", "word_count", "themes", "theme_tags"];

// Filter and count on the server, and request only one visible page of cards.
// The lightweight metadata index preserves the existing combined-filter rules.
export default function useLibraryPage({ ids, sort, active, enabled, booksTotal, excludeIds = [] }) {
  // An archived copy is published but never listed, so the grid's own query
  // leaves those ids out — the same records the index set aside by slug.
  const query = active
    ? { isPublished: true, id: { $in: ids } }
    : { isPublished: true, ...(excludeIds.length ? { id: { $nin: excludeIds } } : {}) };
  const key = active ? ids : "all";
  const count = useQuery({
    queryKey: ["libraryCount", key], enabled: enabled && active,
    queryFn: () => base44.entities.Book.count(query), staleTime: 0,
  });
  const pages = useInfiniteQuery({
    queryKey: ["libraryPage", key, sort, excludeIds.length], enabled,
    initialPageParam: null,
    queryFn: ({ pageParam }) => base44.entities.Book.filter(query, {
      sort: sort === "az" ? "title" : sort === "price-asc" ? "price" : "-created_date",
      limit: 24, fields: CARD_FIELDS, ...(pageParam ? { cursor: pageParam } : {}),
    }),
    getNextPageParam: (page) => page.has_more ? page.next_cursor : undefined,
    staleTime: 0,
  });
  return {
    books: pages.data?.pages.flatMap((page) => page.items) || [],
    total: active ? count.data : booksTotal,
    loading: enabled && (pages.isPending || (active && count.isPending)),
    error: pages.error || count.error,
    hasMore: pages.hasNextPage, loadingMore: pages.isFetchingNextPage,
    loadMore: pages.fetchNextPage,
    retry: () => { pages.refetch(); if (active) count.refetch(); },
  };
}