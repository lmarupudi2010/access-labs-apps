import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { fetchCatalogCounts } from "@/lib/catalogCounts";

export function useHomeData() {
  const [state, setState] = useState({
    setting: null,
    apps: [],
    books: [],
    digital: [],
    printables: [],
    posts: [],
    publishedBookCount: 0,
    productCount: 0,
    safetyPrintableCount: 0,
    weeklyMenuCount: 0,
    printableCount: 0,
    pageCount: 0,
    ageMin: null,
    ageMax: null,
    rating: { average: 0, count: 0 },
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const safe = (p, fallback) => p.catch(() => fallback);
    (async () => {
      const [settings, apps, books, digital, printables, posts, counts] = await Promise.all([
        safe(base44.entities.SiteSetting.list(), []),
        safe(base44.entities.App.filter({ featured: true, isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.Book.filter({ featured: true, isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.DigitalProduct.filter({ isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.BlogPost.filter({ isPublished: true }, "-publishedDate", 50), []),
        fetchCatalogCounts(),
      ]);
      if (cancelled) return;
      setState({
        setting: settings[0] || null,
        apps,
        books,
        digital,
        printables,
        posts,
        publishedBookCount: counts.stories,
        productCount: counts.digital,
        safetyPrintableCount: counts.safety,
        weeklyMenuCount: counts.menus,
        printableCount: counts.printables,
        pageCount: counts.pages,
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