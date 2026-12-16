import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { format, subDays } from "date-fns";

// The last 30 days of coloring QR scans, from the ColoringScan records written
// by recordColoringScan: one point per day (empty days kept at zero, so the
// graph never invents activity) and one total per book.
export default function useColoringScanStats() {
  const [state, setState] = useState({ loading: true, days: [], books: [], total: 0, busiest: null });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const start = subDays(new Date(), 29);
      start.setHours(0, 0, 0, 0);
      const query = { scanned_at: { $gte: start.toISOString() } };

      const [daily, perBook, allBooks] = await Promise.all([
        base44.entities.ColoringScan.aggregate({
          query,
          dateBucket: { field: "scanned_at", unit: "day" },
        }).catch(() => ({ rows: [] })),
        base44.entities.ColoringScan.aggregate({ query, groupBy: "bookId" }).catch(() => ({ rows: [] })),
        base44.entities.Book.list("-created_date", 2000).catch(() => []),
      ]);
      if (cancelled) return;

      const byDay = {};
      (daily?.rows || []).forEach((row) => {
        byDay[String(row.scanned_at).slice(0, 10)] = Number(row.count) || 0;
      });
      const days = Array.from({ length: 30 }, (_, i) => {
        const date = subDays(new Date(), 29 - i);
        const key = format(date, "yyyy-MM-dd");
        return { key, label: format(date, "d MMM"), count: byDay[key] || 0 };
      });

      const records = {};
      (allBooks || []).forEach((book) => {
        records[book.id] = book;
      });
      const books = (perBook?.rows || [])
        .map((row) => ({
          id: row.bookId,
          title: records[row.bookId]?.title || "Unknown book",
          catalogNumber: records[row.bookId]?.catalogNumber || "",
          count: Number(row.count) || 0,
        }))
        .sort((a, b) => b.count - a.count);

      const total = days.reduce((sum, day) => sum + day.count, 0);
      const busiest = days.reduce((best, day) => (day.count > (best?.count || 0) ? day : best), null);

      setState({ loading: false, days, books, total, busiest });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}