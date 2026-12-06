import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { loadSeriesBooks } from "@/lib/bookSeries";
import { sortSeriesBooks } from "@/lib/bookFilters";

const EMPTY = { row: null, books: [], total: null, nextCursor: null };

export default function useBookSeries(book) {
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setData(EMPTY);
    if (!book?.series) return;
    setLoading(true);
    (async () => {
      try {
        const value = String(book.series).trim();
        const page = await base44.entities.Series.filter(
          { $or: [{ id: value }, { slug: value }, { name: value }] }, { limit: 1 }
        );
        // A series that has no Series record of its own is named only on its
        // books. Matching on that name still gives the book its real total, so
        // a six-book series never reads as a single book.
        const row = page.items[0] || { id: value, name: value, slug: value };
        if (cancelled) return;
        const result = await loadSeriesBooks(row);
        if (!cancelled) setData({ row, ...result });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [book?.id, book?.series]);

  const loadMore = async () => {
    if (!data.nextCursor || loading) return;
    setLoading(true);
    try {
      const page = await loadSeriesBooks(data.row, data.nextCursor);
      setData((current) => current.row?.id === data.row.id
        ? { ...current, ...page, books: sortSeriesBooks([...new Map([...current.books, ...page.books].map((b) => [b.id, b])).values()]) }
        : current);
    } finally { setLoading(false); }
  };
  return { seriesRow: data.row, seriesOrder: data.books, storyCount: data.total,
    hasMore: !!data.nextCursor, loading, loadMore };
}