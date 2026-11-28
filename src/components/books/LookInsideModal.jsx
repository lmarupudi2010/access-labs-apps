import React, { useEffect, useState } from "react";
import { X, BookOpen, FileText, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { openPreviewPdf } from "@/lib/previewPdf";

// "Look inside": the first three illustrated spreads of a book, fetched from the
// server (BookPage is admin-only). Art and page numbers only — the story text is
// never in this preview, and there is no reader and no narration here.
export default function LookInsideModal({ book, onClose }) {
  const [status, setStatus] = useState("loading");
  const [spreads, setSpreads] = useState([]);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);

  const viewPdf = async () => {
    setPdfBusy(true);
    setPdfError(false);
    try {
      await openPreviewPdf({ title: book.title, spreads });
    } catch {
      setPdfError(true);
    } finally {
      setPdfBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    base44.functions
      .invoke("getBookPreview", { bookId: book.id })
      .then((res) => {
        if (cancelled) return;
        const list = (res?.data && res.data.spreads) || [];
        setSpreads(list);
        setStatus(list.length ? "ready" : "empty");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [book.id]);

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
          {status === "loading" && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="aspect-[4/3] rounded-2xl bg-muted animate-pulse" />
              ))}
            </div>
          )}

          {(status === "empty" || status === "error") && (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center">
              <BookOpen className="w-8 h-8 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-muted-foreground">
                {status === "error"
                  ? "The preview couldn't load just now — please try again."
                  : "A preview for this book is coming soon."}
              </p>
            </div>
          )}

          {status === "ready" && (
            <>
              {/* The spreads fill the wide screen: two across on a tablet and
                  three across on a desktop, each one as large as the page allows. */}
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {spreads.map((spread) => (
                  <figure key={spread.pageNumber} className="rounded-2xl overflow-hidden bg-muted border border-border">
                    <Image
                      src={spread.illustrationUrl}
                      alt={`${book.title}, page ${spread.pageNumber}`}
                      className="w-full aspect-[4/3] object-cover"
                      fittingType="fill"
                    />
                    <figcaption className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                      Page {spread.pageNumber}
                    </figcaption>
                  </figure>
                ))}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  The first three spreads. The full story opens in the reader.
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