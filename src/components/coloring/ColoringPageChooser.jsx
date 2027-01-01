import React, { useEffect, useRef, useState } from "react";
import usePdfPageImages from "@/hooks/usePdfPageImages";
import { PageBatchControls } from "@/components/printables/PdfPageBatch";
import { listBatch, PAGE_BATCH_SIZE } from "@/lib/pdfPageBatch";

// The pictures of the book as small cards, ten at a time. It is drawn only while
// the coloring desk is closed, so a tablet never holds ten large pages in memory
// behind the one being colored.
export default function ColoringPageChooser({ url, title, pages, selected, onSelect, onFileError }) {
  const at = Math.max(0, pages.indexOf(selected));
  const [batch, setBatch] = useState(Math.floor(at / PAGE_BATCH_SIZE));
  const view = listBatch(pages, batch);
  const { frameRef, images, status } = usePdfPageImages(url, view.items, "thumb");
  const pictures = Object.fromEntries(images.map((page) => [page.pageNumber, page.imageUrl]));
  const asked = useRef(false);

  // An address that ran out is asked for again once.
  useEffect(() => {
    if (status !== "error" || asked.current) return;
    asked.current = true;
    onFileError?.();
  }, [status, onFileError]);

  return (
    <div ref={frameRef} className="w-full">
      <PageBatchControls
        start={view.items[0]}
        end={view.items[view.items.length - 1]}
        total={pages[pages.length - 1]}
        hasPrevious={view.hasPrevious}
        hasNext={view.hasNext}
        onPrevious={() => setBatch(view.index - 1)}
        onNext={() => setBatch(view.index + 1)}
      />
      <ol className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {view.items.map((n) => (
          <li key={n}>
            <button
              type="button"
              onClick={() => onSelect(n)}
              aria-current={n === selected ? "page" : undefined}
              className={`block w-full overflow-hidden rounded-2xl border-2 bg-white text-left ${
                n === selected ? "border-primary ring-2 ring-primary/30" : "border-border"
              }`}
            >
              {pictures[n] ? (
                <img src={pictures[n]} alt={`${title}, page ${n}`} className="aspect-[3/4] w-full object-contain" decoding="async" />
              ) : (
                <span className="flex aspect-[3/4] w-full items-center justify-center text-sm font-semibold text-muted-foreground">
                  {status === "error" ? "Tap to open" : "Opening…"}
                </span>
              )}
              <span className="block px-3 py-2 text-sm font-semibold text-foreground">Page {n}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
