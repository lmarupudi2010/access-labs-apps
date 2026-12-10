import { useInfiniteQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

const PAGE_SIZE = 24;

// One page of the library. The search term, the filters and the sort order go to
// the server, which searches the book collection, pages the result and returns
// the real total behind it — so the grid, the count and the "Load more" button
// all quote the same server answer. Nothing is filtered in the browser.
//
// onlyIds restricts the result to ids this device can name (its own reading
// history, or a teacher's chosen standard): null means no such restriction, an
// empty list means nothing matches.
export default function useLibraryPage({ q = "", filters = {}, onlyIds = null, sort = "newest", enabled = true }) {
  const request = { q, filters, onlyIds, sort };
  const requestKey = JSON.stringify(request);
  const pages = useInfiniteQuery({
    queryKey: ["librarySearch", requestKey],
    enabled,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const res = await base44.functions.invoke("searchBooks", {
        ...request,
        cursor: pageParam,
        limit: PAGE_SIZE,
      });
      const data = res?.data || {};
      return {
        items: Array.isArray(data.items) ? data.items : [],
        total: Number(data.total) || 0,
        has_more: Boolean(data.has_more),
        next_cursor: Number(data.next_cursor) || 0,
        justAdded: Array.isArray(data.justAdded) ? data.justAdded : [],
      };
    },
    getNextPageParam: (page) => (page.has_more ? page.next_cursor : undefined),
    // The grid keeps the results it already has while the next search is on its
    // way, so typing never blanks the shelf or flashes placeholders.
    placeholderData: (previous) => previous,
    staleTime: 30_000,
  });

  const first = pages.data?.pages?.[0];
  return {
    books: pages.data?.pages.flatMap((page) => page.items) || [],
    total: first ? first.total : 0,
    justAdded: first?.justAdded || [],
    loading: enabled && pages.isPending,
    error: pages.error,
    hasMore: pages.hasNextPage,
    loadingMore: pages.isFetchingNextPage,
    loadMore: pages.fetchNextPage,
    retry: () => pages.refetch(),
  };
}