import React, { useEffect, useState } from "react";
import { X, Images } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";

// Gallery of illustrated spreads for a book. Merges BookPage illustration URLs
// (fetched via the getBookSpreads backend function) with manually curated
// galleryImages from the Book entity. Click any spread to view full size.
export default function BookSpreadGallery({ bookId, bookTitle, galleryImages }) {
  const [spreads, setSpreads] = useState(null);
  const [active, setActive] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const manual = (Array.isArray(galleryImages) ? galleryImages : [])
        .filter(Boolean)
        .map((url, i) => ({ pageNumber: -(i + 1), illustrationUrl: url }));
      try {
        const res = await base44.functions.invoke("getBookSpreads", { bookId });
        if (cancelled) return;
        const pageSpreads = (res?.data?.spreads || []).map((s) => ({
          pageNumber: s.pageNumber,
          illustrationUrl: s.illustrationUrl,
        }));
        setSpreads([...pageSpreads, ...manual]);
      } catch {
        if (!cancelled) setSpreads(manual);
      }
    })();
    return () => { cancelled = true; };
  }, [bookId, galleryImages]);

  if (spreads === null) {
    return (
      <section className="mt-10">
        <div className="flex items-center gap-2 mb-5">
          <span className="w-8 h-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center">
            <Images className="w-4 h-4" />
          </span>
          <h2 className="text-2xl font-extrabold text-foreground">Illustrated Spreads</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl bg-muted/50 animate-pulse aspect-[4/3]" />
          ))}
        </div>
      </section>
    );
  }

  if (spreads.length === 0) return null;

  return (
    <section className="mt-10">
      <div className="flex items-center gap-2 mb-5">
        <span className="w-8 h-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center">
          <Images className="w-4 h-4" />
        </span>
        <h2 className="text-2xl font-extrabold text-foreground">Illustrated Spreads</h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {spreads.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setActive(s.illustrationUrl)}
            className="group rounded-2xl overflow-hidden bg-muted soft-shadow aspect-[4/3] relative"
          >
            <Image
              src={s.illustrationUrl}
              alt={`${bookTitle || "Story"} — spread ${s.pageNumber > 0 ? s.pageNumber : i + 1}`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              fittingType="fill"
            />
            {s.pageNumber > 0 && (
              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full text-xs font-bold bg-black/50 text-white">
                {s.pageNumber}
              </span>
            )}
          </button>
        ))}
      </div>

      {active && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setActive(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 text-white/90 hover:text-white"
            onClick={() => setActive(null)}
            aria-label="Close"
          >
            <X className="w-7 h-7" />
          </button>
          <img
            src={active}
            alt="Illustrated spread"
            className="max-h-[85vh] max-w-full rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </section>
  );
}