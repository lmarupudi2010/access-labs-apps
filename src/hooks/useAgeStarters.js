import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { AGE_BANDS, BAND_LABELS, EXTRA_FREEBIE_SLUG, STARTER_SLUGS } from "@/lib/ageStarters";
import { CACHE_KEYS, forgetCached, loadOnce } from "@/lib/visitCache";

const asArray = (value) => (Array.isArray(value) ? value : value?.items || []);

// Resolves the free starter each age band really gets from live records, so the
// page never names an item that is not there and never shows an empty pack when
// the request failed. My Safe Adults comes back separately: it is the extra every
// band gets, not the headline offer. The answer is cached for the visit.
async function loadStarters() {
  const bookSlugs = AGE_BANDS.flatMap((b) =>
    [STARTER_SLUGS[b].readAlongSlug, STARTER_SLUGS[b].previewSlug].filter(Boolean)
  );
  const printableSlugs = [
    ...AGE_BANDS.map((b) => STARTER_SLUGS[b].printableSlug),
    EXTRA_FREEBIE_SLUG,
  ];
  const [books, printables] = await Promise.all([
    base44.entities.Book.filter({ slug: { $in: bookSlugs }, isPublished: true }, { limit: 20 }),
    base44.entities.Printable.filter({ slug: { $in: printableSlugs }, isPublished: true }, { limit: 20 }),
  ]);
  const bookList = asArray(books);
  const printableList = asArray(printables);
  const findBook = (slug) => (slug ? bookList.find((b) => b.slug === slug) : null);
  const findPrintable = (slug) => printableList.find((p) => p.slug === slug);
  const extra = findPrintable(EXTRA_FREEBIE_SLUG);

  return {
    starters: AGE_BANDS.map((band) => {
      const slugs = STARTER_SLUGS[band];
      const book = findBook(slugs.readAlongSlug);
      const preview = findBook(slugs.previewSlug);
      const printable = findPrintable(slugs.printableSlug);
      return {
        band,
        label: BAND_LABELS[band],
        summary: slugs.label,
        book: book ? { title: book.title, path: `/read-along/${book.id}` } : null,
        preview: preview ? { title: preview.title, path: `/books/${preview.slug || preview.id}` } : null,
        printable: printable
          ? {
              title: printable.title,
              url: printable.downloadUrl || null,
              path: `/Catalog/Printables/${printable.id}`,
            }
          : null,
      };
    }),
    extra: extra
      ? { title: extra.title, url: extra.downloadUrl || null, path: `/Catalog/Printables/${extra.id}` }
      : null,
  };
}

export default function useAgeStarters() {
  const [data, setData] = useState({ starters: null, extra: null, loading: true, error: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData((prev) => ({ ...prev, loading: true, error: false }));
    loadOnce(CACHE_KEYS.ageStarters, loadStarters)
      .then((value) => {
        if (!cancelled) setData({ ...value, loading: false, error: false });
      })
      .catch(() => {
        if (!cancelled) setData({ starters: null, extra: null, loading: false, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return {
    ...data,
    retry: () => {
      forgetCached(CACHE_KEYS.ageStarters);
      setAttempt((n) => n + 1);
    },
  };
}