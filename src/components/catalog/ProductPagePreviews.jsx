import React, { useState } from "react";
import { Image } from "@/components/ui/image";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PageBatchControls } from "@/components/printables/PdfPageBatch";
import { listBatch } from "@/lib/pdfPageBatch";

// The page-by-page preview for a product. The first ten pages are shown, and
// the next control shows the following ten. A click opens that page large.
// Renders nothing until pages are attached to the product record.
export default function ProductPagePreviews({ pages, title }) {
  const [open, setOpen] = useState(null);
  const [batch, setBatch] = useState(0);
  if (!pages || pages.length === 0) return null;
  const view = listBatch(pages, batch);

  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-extrabold text-foreground mb-2">Look at the pages</h2>
      <p className="text-sm text-muted-foreground mb-5">The first ten pages, then the next ten. Tap a page to see it larger.</p>
      <PageBatchControls
        start={view.index * 10 + 1}
        end={view.index * 10 + view.items.length}
        total={pages.length}
        hasPrevious={view.hasPrevious}
        hasNext={view.hasNext}
        onPrevious={() => setBatch((value) => value - 1)}
        onNext={() => setBatch((value) => value + 1)}
      />

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {view.items.map((src, offset) => {
          const number = view.index * 10 + offset + 1;
          return (
            <button
              key={src}
              type="button"
              onClick={() => setOpen(number - 1)}
              className="group rounded-2xl overflow-hidden border border-border bg-card text-left transition-colors hover:border-primary/50"
            >
              <div className="bg-white">
                <Image
                  src={src}
                  alt={`${title} — page ${number}`}
                  className="h-auto w-full object-contain"
                  fittingType="fit"
                  loading="lazy"
                />
              </div>
              <span className="block px-3 py-2 text-sm font-semibold text-muted-foreground group-hover:text-primary">
                Page {number} of {pages.length}
              </span>
            </button>
          );
        })}
      </div>

      <Dialog open={open !== null} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-5xl p-4">
          <DialogTitle className="sr-only">{title} page preview</DialogTitle>
          {open !== null && (
            <Image
              src={pages[open]}
              alt={`${title} — page ${open + 1}`}
              className="h-auto w-full max-h-[85vh] object-contain"
              fittingType="fit"
            />
          )}
          <p className="mt-2 text-center text-xs font-semibold text-muted-foreground">
            Page {open + 1} of {pages.length}
          </p>
        </DialogContent>
      </Dialog>
    </section>
  );
}