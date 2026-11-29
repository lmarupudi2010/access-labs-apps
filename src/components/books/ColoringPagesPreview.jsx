import React, { useEffect, useState } from "react";
import { Image } from "@/components/ui/image";
import { loadColoringPages } from "@/lib/coloringPages";

// A small look at the colouring pages before anything is sent to the printer:
// the pages a grown-up will choose from when they press Print.
export default function ColoringPagesPreview({ book, pdfUrl, limit = 8 }) {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadColoringPages({ book, pdfUrl })
      .then((list) => {
        if (!cancelled) setPages(list);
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
  }, [book?.id, pdfUrl]);

  if (loading) {
    return <p className="text-xs text-muted-foreground">Loading the colouring pages…</p>;
  }
  if (!pages.length) return null;

  const shown = pages.slice(0, limit);
  const extra = pages.length - shown.length;

  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
        {pages.length} colouring page{pages.length === 1 ? "" : "s"}
      </p>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
        {shown.map((page) => (
          <div
            key={page.pageNumber}
            className="relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-card"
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
            <span className="absolute bottom-0.5 right-0.5 rounded bg-card/90 px-1 text-[10px] font-semibold text-foreground">
              {page.pageNumber}
            </span>
          </div>
        ))}
        {extra > 0 && (
          <div className="flex aspect-[3/4] w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-border text-xs font-semibold text-muted-foreground">
            +{extra}
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Press Print to choose which of these pages go to the printer.
      </p>
    </div>
  );
}