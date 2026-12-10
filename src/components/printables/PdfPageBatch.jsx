import React, { useEffect, useState } from "react";
import usePdfPageImages from "@/hooks/usePdfPageImages";
import { batchWindow, PAGE_BATCH_SIZE } from "@/lib/pdfPageBatch";

const CONTROL =
  "inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground disabled:opacity-50";

// Previous pages / Next pages, shared by the preview, the draw view, and the
// coloring chooser. Hidden when the file already fits in one batch.
export function PageBatchControls({ start, end, total, hasPrevious, hasNext, onPrevious, onNext }) {
  if (!start || !end) return null;
  const more = hasPrevious || hasNext;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {more && (
        <button type="button" onClick={onPrevious} disabled={!hasPrevious} className={CONTROL}>
          Previous pages
        </button>
      )}
      <span className="text-sm text-muted-foreground">
        Pages {start}–{end}{total ? ` of ${total}` : ""}
      </span>
      {more && (
        <button type="button" onClick={onNext} disabled={!hasNext} className={CONTROL}>
          Next pages
        </button>
      )}
    </div>
  );
}

// The on-screen pages of one PDF: the first ten, then the next ten when asked.
// Each page is the full width of the column so a phone shows it large.
export default function PdfPageBatch({
  url,
  title = "Page",
  selected = 0,
  onSelect,
  onCount,
  batchIndex,
  onBatchChange,
}) {
  const [localBatch, setLocalBatch] = useState(0);
  const batch = batchIndex == null ? localBatch : batchIndex;
  const request = batchWindow(batch, 0);
  const { frameRef, images, pageCount, status } = usePdfPageImages(url, request.pages, "stack");

  useEffect(() => {
    if (pageCount) onCount?.(pageCount);
  }, [pageCount, onCount]);

  useEffect(() => {
    setLocalBatch(0);
  }, [url]);

  if (!url) return null;

  const known = batchWindow(batch, pageCount || 0);
  const start = images[0]?.pageNumber || request.start;
  const end = images[images.length - 1]?.pageNumber || request.end;
  const total = pageCount || 0;
  const hasNext = total ? known.hasNext : false;
  const hasPrevious = batch > 0;

  const go = (next) => {
    if (batchIndex == null) setLocalBatch(next);
    onBatchChange?.(next);
    onSelect?.(next * PAGE_BATCH_SIZE + 1);
  };

  return (
    <div ref={frameRef} className="w-full">
      <PageBatchControls
        start={status === "loading" && !images.length ? request.start : start}
        end={status === "loading" && !images.length ? request.end : end}
        total={total}
        hasPrevious={hasPrevious}
        hasNext={hasNext}
        onPrevious={() => go(batch - 1)}
        onNext={() => go(batch + 1)}
      />
      {status === "error" && (
        <p className="mt-3 text-sm text-destructive">These pages could not be opened. Please try again.</p>
      )}
      {status === "loading" && !images.length && (
        <p className="mt-3 text-sm text-muted-foreground">Opening these pages…</p>
      )}
      <ol className="mt-4 flex flex-col gap-4">
        {images.map((page) => {
          const current = page.pageNumber === selected;
          const figure = (
            <figure
              className={`overflow-hidden rounded-2xl border bg-white ${
                current ? "border-primary ring-2 ring-primary/30" : "border-border"
              }`}
            >
              <img
                src={page.imageUrl}
                alt={`${title}, page ${page.pageNumber}`}
                className="h-auto w-full"
                decoding="async"
              />
              <figcaption className="px-3 py-2 text-sm font-semibold text-foreground">
                Page {page.pageNumber}
                {onSelect ? (current ? " · drawing" : " · draw this page") : ""}
              </figcaption>
            </figure>
          );
          return (
            <li key={page.pageNumber}>
              {onSelect ? (
                <button type="button" onClick={() => onSelect(page.pageNumber)} className="block w-full text-left">
                  {figure}
                </button>
              ) : (
                figure
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
