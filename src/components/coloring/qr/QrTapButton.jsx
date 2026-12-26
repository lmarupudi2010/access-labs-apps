import React, { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

// A printed code is a picture. Tapping it opens the same page a scan opens,
// in a pop-up with a clear Close button.
export default function QrTapButton({ src, alt, href, size = 120, lockedNote = "" }) {
  const [open, setOpen] = useState(false);
  if (!src || !href) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-xl border border-border bg-white p-1.5"
        aria-label={alt || "Tap or scan to color"}
      >
        <img src={src} alt={alt || ""} width={size} height={size} className="rounded-lg" style={{ width: size, height: size }} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-[100dvh] max-w-none flex-col gap-3 rounded-none p-3 sm:h-[90vh] sm:max-w-3xl sm:rounded-2xl">
          <DialogTitle className="pr-8 text-base">Tap or scan to color</DialogTitle>
          {lockedNote ? <p className="text-sm text-muted-foreground">{lockedNote}</p> : null}
          <iframe title={alt || "Coloring page"} src={href} className="min-h-0 w-full flex-1 rounded-xl border border-border bg-white" />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
          >
            Close
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
