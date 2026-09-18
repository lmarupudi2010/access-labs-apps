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
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const safe = (p, fallback) => p.catch(() => fallback);
    (async () => {
      const [settings, apps, books, digital, printables, posts] = await Promise.all([
        safe(base44.entities.SiteSetting.list(), []),
        safe(base44.entities.App.filter({ featured: true, isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.Book.filter({ featured: true, isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.DigitalProduct.filter({ isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 50), []),
        safe(base44.entities.BlogPost.filter({ isPublished: true }, "-publishedDate", 50), []),
      ]);
      if (cancelled) return;
      setState({
        setting: settings[0] || null,
        apps,
        books,
        digital,
        printables,
        posts,
      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { ...state, loading };
}