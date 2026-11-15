import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { fetchCatalogCounts } from "@/lib/catalogCounts";

// Only what the home page still shows: the admin's own copy, the featured covers
// for the hero, and the numbers the hero and the books link quote.
export function useHomeData() {
  const [state, setState] = useState({
    setting: null,
    books: [],
    publishedBookCount: 0,
    printablesCount: 0,
    safetyCount: 0,
    ageMin: null,
    ageMax: null,
    rating: { average: 0, count: 0 },
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const safe = (p, fallback) => p.catch(() => fallback);
    (async () => {
      const [settings, books, counts] = await Promise.all([
        safe(base44.entities.SiteSetting.list(), []),
        safe(base44.entities.Book.filter({ featured: true, isPublished: true }, "sortOrder", 50), []),
        fetchCatalogCounts(),
      ]);
      if (cancelled) return;
      setState({
        setting: settings[0] || null,
        books,
        publishedBookCount: counts.stories,
        printablesCount: counts.printables,
        safetyCount: counts.safety,
        ageMin: counts.ageMin,
        ageMax: counts.ageMax,
        rating: counts.rating,
      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { ...state, loading };
}