import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { fetchCatalogCounts } from "@/lib/catalogCounts";

// Only what the home page still shows: the admin's own copy, the story-book
// covers the hero scrolls, and the numbers the hero and the books link quote.
export function useHomeData() {
  const [state, setState] = useState({
    setting: null,
    books: [],
    freeBook: null,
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
      const [settings, books, freeBooks, counts] = await Promise.all([
        safe(base44.entities.SiteSetting.list(), []),
        // The hero scrolls the site's own story books — the illustrated
        // read-alongs imported from Google Drive — never the colouring books,
        // whose covers were what it used to show.
        safe(base44.entities.Book.filter({ isPublished: true, readAlongEnabled: true }, "sortOrder", 50), []),
        // The one title "Start reading free" opens: a free book with read-along
        // pages, in catalogue order.
        safe(base44.entities.Book.filter({ isFree: true, isPublished: true }, "sortOrder", 10), []),
        fetchCatalogCounts(),
      ]);
      if (cancelled) return;
      const freeList = Array.isArray(freeBooks) ? freeBooks : [];
      const freeBook =
        freeList.find((b) => b.readAlongEnabled !== false) || freeList[0] || null;
      setState({
        setting: settings[0] || null,
        books,
        freeBook,
        publishedBookCount: counts.stories,
        printablesCount: counts.printables,
        safetyCount: counts.safetySheets,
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