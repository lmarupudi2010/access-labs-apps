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
      const [home, freeBooks, counts] = await Promise.all([
        safe(base44.entities.SiteSetting.list().then(async (settings) => {
          const setting = settings[0] || null;
          const images = setting?.heroBookImages || [];
          const query = { isPublished: true, readAlongEnabled: true };
          if (images.length) query.id = { $in: images.map((image) => image.bookId) };
          const { items } = await base44.entities.Book.filter(query, { sort: "sortOrder", limit: images.length || 50 });
          const covers = new Map(images.map((image) => [image.bookId, image.imageUrl]));
          return { setting, books: items.map((book) => ({ ...book, coverImageUrl: covers.get(book.id) || book.coverImageUrl })) };
        }), { setting: null, books: [] }),
        // The free-reading button still opens the catalogue's own free title.
        safe(base44.entities.Book.filter({ isFree: true, isPublished: true }, "sortOrder", 10), []),
        fetchCatalogCounts(),
      ]);
      if (cancelled) return;
      const freeList = Array.isArray(freeBooks) ? freeBooks : [];
      const freeBook =
        freeList.find((b) => b.readAlongEnabled !== false) || freeList[0] || null;
      setState({
        setting: home.setting,
        books: home.books,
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