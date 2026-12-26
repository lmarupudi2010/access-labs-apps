import React, { useEffect, useState } from "react";
import { X, BookOpen, FileText, Loader2 } from "lucide-react";
import { Image } from "@/components/ui/image";
import { openPreviewPdf } from "@/lib/previewPdf";
import useBookSamplePages from "@/hooks/useBookSamplePages";
import { isPrintableType } from "@/lib/bookType";
import { sampleHeading } from "@/lib/sampleHeading";

// "Look inside": the book's three sample pages, from the server's own rules —
// art and page numbers only, never the story text. A collection labels each page
// with the story it comes from, and a printable whose pages live in its PDF
// shows three of the PDF's own pages.
export default function LookInsideModal({ book, spreads: givenSpreads, onClose }) {
  const { spreads, loading: serverLoading, error } = useBookSamplePages(book);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  // A book whose samples were chosen by hand hands them in, so the panel shows
  // exactly those; every other book reads the pages the server picks for it.
  const list = givenSpreads || spreads || [];
  const loading = givenSpreads ? false : serverLoading;
  // The book's own Look inside picture leads the panel; a book without one shows
  // its front cover when its samples were chosen by hand.
  const coverCandidate =
    String(book?.lookInsideCoverUrl || "").trim() ||
    (givenSpreads ? String(book?.coverImageUrl || "").trim() : "");
  // The printable strip already leads with the cover. Do not show that cover twice.
  const listHasCover = list.some(
    (spread) =>
      spread?.label === "Cover" ||
      spread?.pageNumber === 0 ||
      (coverCandidate && spread?.illustrationUrl === coverCandidate)
  );
  const coverUrl = listHasCover ? "" : coverCandidate;
  const displayed = coverUrl ? [{ label: "Cover", illustrationUrl: coverUrl }, ...list] : list;

  const viewPdf = async () => {
    setPdfBusy(true);
    setPdfError(false);
    try {
      await openPreviewPdf({ title: book.title, spreads: displayed });
    } catch {
      setPdfError(true);
    } finally {
      setPdfBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-6">
      <div className="absolute inset-0 bg-foreground/50" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Look inside ${book.title}`}
        className="relative my-6 w-full max-w-[1400px] rounded-3xl bg-background border border-border soft-shadow-lg p-5 sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-primary">Look inside</p>
            <h2 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-foreground leading-tight">
              {book.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="shrink-0 w-9 h-9 rounded-full bg-muted flex items-center justify-center hover:bg-muted/70"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {loading && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="aspect-[4/3] rounded-2xl bg-muted animate-pulse" />
              ))}
            </div>
          )}

          {!loading && (error || !list.length) && !coverUrl && (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center">
              <BookOpen className="w-8 h-8 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-muted-foreground">
                {error
                  ? "The preview couldn't load just now — please try again."
                  : "The first pages of this book can't be shown just now."}
              </p>
            </div>
          )}

          {!loading && list.length > 0 && (
            <>
              {/* The book's own cover leads the panel when its samples were
                  chosen by hand, so the preview opens on the artwork itself. */}
              {coverUrl && (
                <figure className="overflow-hidden rounded-2xl bg-muted border border-border">
                  <Image
                    src={coverUrl}
                    alt={`${book.title} cover`}
                    className="mx-auto h-[50vh] w-full object-contain"
                    fittingType="fit"
                  />
                  <figcaption className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                    Cover
                  </figcaption>
                </figure>
              )}
              {/* The spreads fill the wide screen: two across on a tablet and
                  three across on a desktop, each one as large as the page allows. */}
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((spread, index) => (
                  <figure
                    key={`${spread.label || "page"}-${spread.pageNumber}-${index}`}
                    className="rounded-2xl overflow-hidden bg-muted border border-border"
                  >
                    <Image
                      src={spread.illustrationUrl}
                      alt={`${book.title}, ${spread.label ? spread.label : `page ${spread.pageNumber}`}`}
                      className="w-full max-h-[60vh] bg-card object-contain"
                      fittingType="fit"
                    />
                    <figcaption className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                      {spread.label || `Page ${spread.pageNumber}`}
                    </figcaption>
                  </figure>
                ))}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  {isPrintableType(book)
                    ? `${sampleHeading(displayed)}. The rest of the book stays with a purchase or a plan.`
                    : "Sample pages. The full book opens in the reader."}
                </p>
                <button
                  type="button"
                  onClick={viewPdf}
                  disabled={pdfBusy}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
                >
                  {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                  {pdfBusy ? "Preparing PDF…" : "View as PDF"}
                </button>
              </div>
              {pdfError && (
                <p className="text-sm font-semibold text-destructive">
                  The PDF preview couldn&rsquo;t be prepared just now. Please try again.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}