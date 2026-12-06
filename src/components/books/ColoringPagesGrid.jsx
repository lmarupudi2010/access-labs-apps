import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Download, Loader2 } from "lucide-react";
import { Image } from "@/components/ui/image";
import { loadColoringPages } from "@/lib/coloringPages";
import { coloringPagePath } from "@/lib/coloringPageId";
import { renderPdfThumbnails } from "@/lib/pdfThumbs";

// The book's printable pages as a grid of thumbnails, right under the Print
// button: a grown-up ticks the pages they want, and Print sends exactly those to
// the printer. A PDF's pages are drawn into their thumbnails one after another,
// so the grid appears at once and fills in instead of sitting on a spinner. The
// pages are reported up so the button knows the count.
export default function ColoringPagesGrid({ book, pdfUrl, noun = "coloring page", selected, onSelectedChange, onPagesLoaded }) {
  const [pages, setPages] = useState([]);
  const [thumbs, setThumbs] = useState({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    setThumbs({});
    loadColoringPages({ book, pdfUrl })
      .then((list) => {
        if (cancelled) return;
        setPages(list);
        setFailed(!list.length);
        onPagesLoaded?.(list);
      })
      .catch(() => {
        if (cancelled) return;
        setPages([]);
        setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // The callback is called once per load; it is not a dependency of the load.
  }, [book?.id, pdfUrl]);

  // A PDF has no page pictures of its own until they are drawn: each page is
  // rendered to a small thumbnail in turn.
  useEffect(() => {
    const fromPdf = Boolean(pdfUrl) && pages.length > 0 && pages.every((page) => !page.imageUrl);
    if (!fromPdf) return undefined;
    let cancelled = false;
    renderPdfThumbnails(
      pdfUrl,
      pages.map((page) => page.pageNumber),
      (pageNumber, imageUrl) => {
        if (!cancelled) setThumbs((current) => ({ ...current, [pageNumber]: imageUrl }));
      }
    ).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [pages, pdfUrl]);

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading the {noun}s…
      </p>
    );
  }

  if (!pages.length) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 p-4">
        <p className="text-sm font-semibold text-muted-foreground">Sample pages could not load.</p>
        {pdfUrl && (
          <a
            href={pdfUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Download className="h-4 w-4" /> Download PDF
          </a>
        )}
      </div>
    );
  }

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
          const image = page.imageUrl || thumbs[page.pageNumber];
          return (
            <div
              key={page.pageNumber}
              className={`relative aspect-[3/4] overflow-hidden rounded-lg border-2 bg-card ${
                on ? "border-primary ring-2 ring-primary/25" : "border-border"
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(page.pageNumber)}
                aria-pressed={on}
                aria-label={`Page ${page.pageNumber}${on ? ", selected" : ""}`}
                className="absolute inset-0"
              >
                {image ? (
                  <Image
                    src={image}
                    alt={`${noun} ${page.pageNumber}`}
                    fittingType="fit"
                    loading="lazy"
                    className="h-full w-full"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground">
                    {page.pageNumber}
                  </span>
                )}
              </button>
              <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-card/90 px-1 text-[10px] font-semibold text-foreground">
                {page.pageNumber}
              </span>
              {book?.id && (
                <Link
                  to={coloringPagePath(book.id, page.pageNumber)}
                  className="absolute right-0.5 top-0.5 z-10 rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground"
                >
                  Color
                </Link>
              )}
              {on && (
                <span className="pointer-events-none absolute left-0.5 top-0.5 rounded-full bg-primary p-0.5 text-primary-foreground">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        {failed && !Object.keys(thumbs).length
          ? "The page pictures could not be drawn — the Download PDF button above has every page."
          : "Tick the pages you want, then press Print. Only the ticked pages go to the printer."}
      </p>
    </div>
  );
}