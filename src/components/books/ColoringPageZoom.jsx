import React, { useEffect, useState } from "react";
import { ZoomIn, ZoomOut, Printer, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Image } from "@/components/ui/image";

// One page of a printable, opened from the print preview so a grown-up can look
// closely at the small details — a dotted line, a name field, a caption — before
// printing. The page enlarges with the zoom buttons or a tap on the picture, and
// it can be printed on its own from here.
const ZOOM_STEPS = [1, 1.5, 2, 3];

export default function ColoringPageZoom({
  open,
  onOpenChange,
  pageNumber = 1,
  imageUrl,
  onPrintPage,
  printing = false,
}) {
  const [step, setStep] = useState(0);

  // Every page opens at its own natural size.
  useEffect(() => {
    if (open) setStep(0);
  }, [open, pageNumber]);

  const zoom = ZOOM_STEPS[step];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!flex max-w-3xl max-h-[92dvh] flex-col gap-3 overflow-hidden p-4 sm:p-6">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle>Page {pageNumber}</DialogTitle>
          <DialogDescription>
            Tap the picture or use the zoom buttons to look more closely.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-auto rounded-xl bg-muted p-2">
          {imageUrl ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) % ZOOM_STEPS.length)}
              aria-label={step === ZOOM_STEPS.length - 1 ? "Shrink the page" : "Enlarge the page"}
              className="block w-full cursor-zoom-in"
            >
              <div className="mx-auto" style={{ width: `${zoom * 100}%` }}>
                <Image
                  src={imageUrl}
                  alt={`Coloring page ${pageNumber}`}
                  fittingType="fit"
                  className="h-auto w-full"
                />
              </div>
            </button>
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">
              This page is still being drawn.
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              aria-label="Zoom out"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border hover:border-primary/40 disabled:opacity-40"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[3.5rem] text-center text-sm font-semibold">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(s + 1, ZOOM_STEPS.length - 1))}
              disabled={step === ZOOM_STEPS.length - 1}
              aria-label="Zoom in"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border hover:border-primary/40 disabled:opacity-40"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={onPrintPage}
            disabled={printing || !imageUrl}
            aria-busy={printing}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
          >
            {printing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Printer className="h-4 w-4" aria-hidden="true" />
            )}
            {printing ? "Opening print…" : "Print this page"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}