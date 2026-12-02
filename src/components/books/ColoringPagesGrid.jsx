import React, { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Image } from "@/components/ui/image";
import { loadColoringPages } from "@/lib/coloringPages";

// The book's printable pages as a grid of thumbnails, right under the Print
// button: a grown-up ticks the pages they want, and Print sends exactly those to
// the printer. The pages are reported up so the button knows the count.
export default function ColoringPagesGrid({ book, pdfUrl, noun = "coloring page", selected, onSelectedChange, onPagesLoaded }) {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadColoringPages({ book, pdfUrl })
      .then((list) => {
        if (cancelled) return;
        setPages(list);
        onPagesLoaded?.(list);
      })
      .catch(() => {
        if (!cancelled) setPages([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // The callback is called once per load; it is not a dependency of the load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id, pdfUrl]);

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading the {noun}s…
      </p>
    );
  }
  if (!pages.length) return null;

  const toggle = (pageNumber) =>
    onSelectedChange(
      selected.includes(pageNumber)
        ? selected.filter((n) => n !== pageNumber)
        : [...selected, pageNumber]
    );

  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {pages.length} {noun}{pages.length === 1 ? "" : "s"} · {selected.length} selected
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onSelectedChange(pages.map((p) => p.pageNumber))}
            className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold hover:border-primary/40"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => onSelectedChange([])}
            className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold hover:border-primary/40"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="mt-2 grid max-h-72 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-5 md:grid-cols-6">
        {pages.map((page) => {
          const on = selected.includes(page.pageNumber);
          return (
            <button
              key={page.pageNumber}
              type="button"
              onClick={() => toggle(page.pageNumber)}
              aria-pressed={on}
              aria-label={`Page ${page.pageNumber}${on ? ", selected" : ""}`}
              className={`relative aspect-[3/4] overflow-hidden rounded-lg border-2 bg-card transition ${
                on ? "border-primary ring-2 ring-primary/25" : "border-border hover:border-primary/40"
              }`}
            >
              {page.imageUrl ? (
                <Image
                  src={page.imageUrl}
                  alt={`Coloring page ${page.pageNumber}`}
                  fittingType="fit"
                  className="h-full w-full"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground">
                  {page.pageNumber}
                </span>
              )}
              <span className="absolute bottom-0.5 left-0.5 rounded bg-card/90 px-1 text-[10px] font-semibold text-foreground">
                {page.pageNumber}
              </span>
              {on && (
                <span className="absolute right-0.5 top-0.5 rounded-full bg-primary p-0.5 text-primary-foreground">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        Tick the pages you want, then press Print. Only the ticked pages go to the printer.
      </p>
    </div>
  );
}