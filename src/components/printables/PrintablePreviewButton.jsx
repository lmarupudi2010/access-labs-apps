import React, { useState } from "react";
import { Eye } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import PdfPageBatch from "@/components/printables/PdfPageBatch";
import { useFileForViewing } from "@/lib/protectedDownloads";

const DEFAULT_BUTTON =
  "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary font-semibold hover:bg-primary/10 transition-colors disabled:opacity-60";

// A quick look at a printable before it is downloaded: the file's first few
// sample pages for a visitor the server hasn't allowed the whole sheet, and the
// whole file for one it has. Nothing is fetched until the button is pressed, and
// the sample is built on the server, so the stored address never reaches the
// browser.
export default function PrintablePreviewButton({ id, title, className, label = "Preview" }) {
  const [open, setOpen] = useState(false);
  const { url, isSample, loading, reason } = useFileForViewing("printable", id, open);

  if (!id) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className || DEFAULT_BUTTON}
        aria-haspopup="dialog"
      >
        <Eye className="w-4 h-4" aria-hidden="true" /> {label}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="pr-6 text-lg font-bold text-foreground">
              {title || "Printable preview"}
            </DialogTitle>
          </DialogHeader>

          {reason === "rate_limited" ? (
            <p className="text-sm text-muted-foreground">
              Too many previews from here just now. Please try again in a little while.
            </p>
          ) : loading ? (
            <div className="h-56 animate-pulse rounded-xl bg-muted" aria-label="Loading the preview" />
          ) : !url ? (
            <p className="text-sm text-muted-foreground">
              Sample pages aren&rsquo;t ready for this file yet.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {isSample ? "Sample pages" : "On-screen preview"}
              </p>
              <PdfPageBatch url={url} title={title || "Printable"} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}