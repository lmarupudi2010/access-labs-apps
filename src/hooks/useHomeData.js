import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

export function useHomeData() {
  const [state, setState] = useState({
    setting: null,
    apps: [],
    books: [],
    digital: [],
    printables: [],
    posts: [],
    publishedBookCount: 0,
    safetyPrintableCount: 0,
    weeklyMenuCount: 0,
    printableCount: 0,
    hasRealRatings: false,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const safe = (p, fallback) => p.catch(() => fallback);
    (async () => {
      const [settings, apps, books, digital, printables, posts, publishedBooks, reviews, safetyCount, menuCount, printableCount] = await Promise.all([
        safe(base44.entities.SiteSetting.list(), []),
        safe(base44.entities.App.filter({ featured: true, isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.Book.filter({ featured: true, isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.DigitalProduct.filter({ isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.BlogPost.filter({ isPublished: true }, "-publishedDate", 50), []),
        safe(base44.entities.Book.filter({ isPublished: true }, null, 500), []),
        safe(base44.entities.Review.filter({ status: "approved" }, null, 1), []),
        safe(base44.entities.SafetyPrintable.count({ status: "published" }), 0),
        safe(base44.entities.WeeklyMenu.count({ isPublished: true }), 0),
        safe(base44.entities.Printable.count({ isPublished: true }), 0),
      ]);
      if (cancelled) return;
      setState({
        setting: settings[0] || null,
        apps,
        books,
        digital,
        printables,
        posts,
        publishedBookCount: (publishedBooks || []).length,
        safetyPrintableCount: safetyCount || 0,
        weeklyMenuCount: menuCount || 0,
        printableCount: printableCount || 0,
        hasRealRatings: (reviews || []).length > 0,
      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { ...state, loading };
}