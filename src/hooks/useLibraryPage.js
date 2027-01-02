import { useInfiniteQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { listCursor, listRows } from "@/lib/entityList";
import { withoutRestrictedBooks } from "@/lib/restrictedBooks";

const CARD_FIELDS = ["id", "title", "slug", "author", "category", "bookType", "price", "isFree", "price_digital_inr", "price_paper_usd", "price_paper_inr", "coverImageUrl", "amazon_url", "kindle_url", "readAlongEnabled", "readAlongUrl", "hasReadForMe", "hasReadToMyself", "reading_level", "level_source", "age_min", "age_max", "ageRange", "reading_time_minutes", "word_count", "themes", "theme_tags"];
const PAGE_SIZE = 24;

function serverSort(sort) {
  if (sort === "az") return "title";
  if (sort === "price-asc") return "price";
  return "-created_date";
}

// One page of cards. A filtered view already knows its ids from the metadata
// index, so the count is that list and each request asks for one page of ids.
// Sending every match in one address (the Fiction shelf is 536 ids) is rejected
// as too large and the grid never loads.
export default function useLibraryPage({ ids, sort, active, enabled, booksTotal, excludeIds = [] }) {
  const inactiveQuery = {
    isPublished: true,
    ...(excludeIds.length ? { id: { $nin: excludeIds } } : {}),
  };
  const noMatches = active && ids.length === 0;
  const pages = useInfiniteQuery({
    queryKey: ["libraryPage", active ? ids : "all", sort, excludeIds.length],
    enabled: enabled && !noMatches,
    initialPageParam: active ? 0 : null,
    queryFn: async ({ pageParam }) => {
      if (!active) {
        const page = await base44.entities.Book.filter(inactiveQuery, {
          sort: serverSort(sort),
          limit: PAGE_SIZE,
          fields: CARD_FIELDS,
          ...(pageParam ? { cursor: pageParam } : {}),
        });
        const cursor = listCursor(page);
        return { items: withoutRestrictedBooks(listRows(page)), has_more: Boolean(cursor), next_cursor: cursor };
      }
      const start = pageParam || 0;
      const slice = ids.slice(start, start + PAGE_SIZE);
      const page = await base44.entities.Book.filter(
        { isPublished: true, id: { $in: slice } },
        { limit: slice.length, fields: CARD_FIELDS }
      );
      const items = withoutRestrictedBooks(listRows(page));
      const order = new Map(slice.map((id, index) => [id, index]));
      items.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
      const next = start + PAGE_SIZE;
      return { items, has_more: next < ids.length, next_cursor: next };
    },
    getNextPageParam: (page) => (page.has_more ? page.next_cursor : undefined),
    staleTime: 0,
  });
  return {
    books: pages.data?.pages.flatMap((page) => listRows(page)) || [],
    total: active ? ids.length : booksTotal,
    loading: enabled && !noMatches && pages.isPending,
    error: pages.error,
    hasMore: pages.hasNextPage,
    loadingMore: pages.isFetchingNextPage,
    loadMore: pages.fetchNextPage,
    retry: () => pages.refetch(),
  };
}
