import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { AGE_BANDS, BAND_LABELS, STARTER_SLUGS } from "@/lib/ageStarters";

const asArray = (value) => (Array.isArray(value) ? value : value?.items || []);

// Resolves the free starter each age band really gets — one free read-along and
// one free printable — from live records, so the page never names an item that
// is not there.
export default function useAgeStarters() {
  const [starters, setStarters] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const bookSlugs = AGE_BANDS.map((b) => STARTER_SLUGS[b].readAlongSlug).filter(Boolean);
      const printableSlugs = AGE_BANDS.map((b) => STARTER_SLUGS[b].printableSlug);
      const [books, printables] = await Promise.all([
        base44.entities.Book.filter(
          { slug: { $in: bookSlugs }, isPublished: true },
          { limit: 10 }
        ).catch(() => []),
        base44.entities.Printable.filter(
          { slug: { $in: printableSlugs }, isPublished: true },
          { limit: 10 }
        ).catch(() => []),
      ]);
      if (cancelled) return;
      const bookList = asArray(books);
      const printableList = asArray(printables);

      setStarters(
        AGE_BANDS.map((band) => {
          const slugs = STARTER_SLUGS[band];
          const book = slugs.readAlongSlug
            ? bookList.find((b) => b.slug === slugs.readAlongSlug)
            : null;
          const printable = printableList.find((p) => p.slug === slugs.printableSlug);
          return {
            band,
            label: BAND_LABELS[band],
            book: book ? { title: book.title, path: `/read-along/${book.id}` } : null,
            printable: printable
              ? { title: printable.title, url: printable.downloadUrl || null, id: printable.id }
              : null,
          };
        })
      );
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return starters;
}