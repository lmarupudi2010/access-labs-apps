import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Download, Loader2 } from "lucide-react";
import { loadColoringPages } from "@/lib/coloringPages";
import { coloringPagePath } from "@/lib/coloringPageId";
import { listBatch } from "@/lib/pdfPageBatch";
import usePdfPageImages from "@/hooks/usePdfPageImages";
import { PageBatchControls } from "@/components/printables/PdfPageBatch";

// The book's printable pages, right under the Print button: a grown-up ticks the
// pages they want, and Print sends exactly those to the printer. Only ten pages
// are drawn at a time. The next control draws the following ten. The pages are
// reported up so the button knows the count.
export default function ColoringPagesGrid({ book, pdfUrl, noun = "coloring page", selected, onSelectedChange, onPagesLoaded }) {
  const [pages, setPages] = useState([]);
  const [batch, setBatch] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    setBatch(0);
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

  const view = listBatch(pages, batch);
  const fromPdf = Boolean(pdfUrl) && pages.length > 0 && pages.every((page) => !page.imageUrl);
  const { frameRef, images, status } = usePdfPageImages(
    fromPdf ? pdfUrl : "",
    fromPdf ? view.items.map((page) => page.pageNumber) : [],
    "grid"
  );
  const thumbs = Object.fromEntries(images.map((page) => [page.pageNumber, page.imageUrl]));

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

      <div className="mt-3">
        <PageBatchControls
          start={view.items[0]?.pageNumber}
          end={view.items[view.items.length - 1]?.pageNumber}
          total={pages[pages.length - 1]?.pageNumber || pages.length}
          hasPrevious={view.hasPrevious}
          hasNext={view.hasNext}
          onPrevious={() => setBatch((value) => value - 1)}
          onNext={() => setBatch((value) => value + 1)}
        />
      </div>

      <div ref={frameRef} className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {view.items.map((page) => {
          const on = selected.includes(page.pageNumber);
          const image = page.imageUrl || thumbs[page.pageNumber];
          return (
            <div
              key={page.pageNumber}
              className={`relative overflow-hidden rounded-2xl border-2 bg-white ${
                on ? "border-primary ring-2 ring-primary/25" : "border-border"
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(page.pageNumber)}
                aria-pressed={on}
                aria-label={`Page ${page.pageNumber}${on ? ", selected" : ""}`}
                className="block w-full"
              >
                {image ? (
                  <img
                    src={image}
                    alt={`${noun} ${page.pageNumber}`}
                    className="h-auto w-full"
                    decoding="async"
                  />
                ) : (
                  <span className="flex aspect-[3/4] w-full items-center justify-center text-sm font-bold text-muted-foreground">
                    {status === "error" ? page.pageNumber : "Opening…"}
                  </span>
                )}
              </button>
              <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-card/90 px-1.5 text-xs font-semibold text-foreground">
                {page.pageNumber}
              </span>
              {book?.id && (
                <Link
                  to={coloringPagePath(book.id, page.pageNumber)}
                  className="absolute right-2 top-2 z-10 rounded bg-primary px-2 py-1 text-xs font-bold text-primary-foreground"
                >
                  Color
                </Link>
              )}
              {on && (
                <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-primary p-0.5 text-primary-foreground">
                  <Check className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        {failed || status === "error"
          ? "The page pictures could not be drawn — the Download PDF button above has every page."
          : "Tick the pages you want, then press Print. Only the ticked pages go to the printer. Next pages opens the following ten."}
      </p>
    </div>
  );
}