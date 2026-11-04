import React, { useState } from "react";
import { Image } from "@/components/ui/image";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

// The page-by-page preview grid for a product: every inside page as a thumbnail,
// and a click opens that page large. Renders nothing until pages are attached to
// the product record.
export default function ProductPagePreviews({ pages, title }) {
  const [open, setOpen] = useState(null);
  if (!pages || pages.length === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-extrabold text-foreground mb-2">Every page, up front</h2>
      <p className="text-sm text-muted-foreground mb-5">Tap any page to see it larger.</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {pages.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => setOpen(i)}
            className="group rounded-2xl overflow-hidden border border-border bg-card text-left transition-colors hover:border-primary/50"
          >
            <div className="aspect-[3/4] bg-muted">
              <Image
                src={src}
                alt={`${title} — page ${i + 1}`}
                className="w-full h-full object-cover"
                fittingType="fill"
              />
            </div>
            <span className="block px-3 py-2 text-xs font-semibold text-muted-foreground group-hover:text-primary">
              Page {i + 1} of {pages.length}
            </span>
          </button>
        ))}
      </div>

      <Dialog open={open !== null} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-3xl p-4">
          <DialogTitle className="sr-only">{title} page preview</DialogTitle>
          {open !== null && (
            <Image
              src={pages[open]}
              alt={`${title} — page ${open + 1}`}
              className="w-full max-h-[78vh] object-contain"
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