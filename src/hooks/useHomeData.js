import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { fetchCatalogCounts } from "@/lib/catalogCounts";

// How many covers the hero rotates. The titles themselves are chosen by the
// catalogue at load time (most recently updated first), never listed here.
const HERO_COVERS = 8;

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
      const [setting, freeBooks, counts] = await Promise.all([
        safe(base44.entities.SiteSetting.list().then((settings) => settings[0] || null), null),
        // The free-reading button still opens the catalogue's own free title.
        safe(base44.entities.Book.filter({ isFree: true, isPublished: true }, "sortOrder", 10), []),
        fetchCatalogCounts(),
      ]);
      // The hero scrolls the covers refreshed from Google Drive (refreshHeroCovers
      // writes one entry per published book). Each entry carries the title, slug and
      // author it had at refresh time, so the hero needs no extra book lookup — and
      // a book whose artwork is replaced in Drive shows the new artwork after the
      // next refresh, with no editing on the site. Until that list exists, the hero
      // falls back to the newest published titles and their catalogue covers.
      const overrides = Array.isArray(setting?.heroBookImages)
        ? setting.heroBookImages.filter((item) => item && item.bookId && item.imageUrl)
        : [];
      const heroBooks = overrides.length
        ? overrides.map((item) => ({
            id: item.bookId,
            title: item.title || "",
            slug: item.slug || "",
            author: item.author || "",
            ageRange: item.ageRange || "",
            age_min: item.age_min,
            age_max: item.age_max,
            coverImageUrl: item.imageUrl,
          }))
        : await safe(
            base44.entities.Book.filter(
              { isPublished: true, readAlongEnabled: true },
              { sort: "-updated_date", limit: HERO_COVERS }
            ).then((page) => page.items),
            []
          );
      if (cancelled) return;
      const freeList = Array.isArray(freeBooks) ? freeBooks : [];
      const freeBook =
        freeList.find((b) => b.readAlongEnabled !== false) || freeList[0] || null;
      setState({
        setting,
        books: heroBooks,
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