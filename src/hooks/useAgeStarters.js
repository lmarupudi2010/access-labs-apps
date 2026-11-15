import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { AGE_BANDS, BAND_LABELS, EXTRA_FREEBIE_SLUG, STARTER_SLUGS } from "@/lib/ageStarters";

const asArray = (value) => (Array.isArray(value) ? value : value?.items || []);

// Resolves the free starter each age band really gets from live records, so the
// page never names an item that is not there. My Safe Adults comes back
// separately: it is the extra every band gets, not the headline offer.
export default function useAgeStarters() {
  const [data, setData] = useState({ starters: null, extra: null });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const bookSlugs = AGE_BANDS.flatMap((b) =>
        [STARTER_SLUGS[b].readAlongSlug, STARTER_SLUGS[b].previewSlug].filter(Boolean)
      );
      const printableSlugs = [
        ...AGE_BANDS.map((b) => STARTER_SLUGS[b].printableSlug),
        EXTRA_FREEBIE_SLUG,
      ];
      const [books, printables] = await Promise.all([
        base44.entities.Book.filter(
          { slug: { $in: bookSlugs }, isPublished: true },
          { limit: 20 }
        ).catch(() => []),
        base44.entities.Printable.filter(
          { slug: { $in: printableSlugs }, isPublished: true },
          { limit: 20 }
        ).catch(() => []),
      ]);
      if (cancelled) return;
      const bookList = asArray(books);
      const printableList = asArray(printables);
      const findBook = (slug) => (slug ? bookList.find((b) => b.slug === slug) : null);
      const findPrintable = (slug) => printableList.find((p) => p.slug === slug);

      const extra = findPrintable(EXTRA_FREEBIE_SLUG);
      setData({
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
            preview: preview
              ? { title: preview.title, path: `/books/${preview.slug || preview.id}` }
              : null,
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
          ? {
              title: extra.title,
              url: extra.downloadUrl || null,
              path: `/Catalog/Printables/${extra.id}`,
            }
          : null,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return data;
}