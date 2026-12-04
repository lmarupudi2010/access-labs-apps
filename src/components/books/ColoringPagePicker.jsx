import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Printer, Loader2, Check, Maximize2 } from "lucide-react";
import ColoringPageZoom from "@/components/books/ColoringPageZoom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Image } from "@/components/ui/image";
import { loadColoringPages } from "@/lib/coloringPages";
import { renderPdfThumbnails } from "@/lib/pdfThumbs";
import { printColoringBook } from "@/lib/printColoringBook";
import { printPdfPages } from "@/lib/printColoringPdf";

// The page chooser that opens the moment Print is picked: tick the pages you
// want, and the system print dialog opens straight away with just those pages.
export default function ColoringPagePicker({ open, onOpenChange, book, pdfUrl, title }) {
  const [pages, setPages] = useState([]);
  const [thumbs, setThumbs] = useState({});
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState([]);
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  // True once every page picture has been drawn (or could not be drawn), so the
  // preview can tell "still loading" apart from "there are no pictures".
  const [thumbsDone, setThumbsDone] = useState(false);
  // The page opened in the zoom preview, if any.
  const [zoomPage, setZoomPage] = useState(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    setProgress(null);
    setPages([]);
    setSelected([]);
    setThumbsDone(false);
    loadColoringPages({ book, pdfUrl })
      .then((list) => {
        if (cancelled) return;
        setPages(list);
        setSelected(list.map((p) => p.pageNumber));
      })
      .catch(() => {
        if (!cancelled) setError("The pages could not be listed just now.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, book?.id, pdfUrl]);

  // The pages of a PDF are drawn into thumbnails one after another, so the
  // chooser opens at once and fills in with real page pictures.
  useEffect(() => {
    if (!open || !pages.length) return undefined;
    if (!pdfUrl || pages.some((page) => page.imageUrl)) {
      setThumbsDone(true);
      return undefined;
    }
    let cancelled = false;
    setThumbs({});
    renderPdfThumbnails(
      pdfUrl,
      pages.map((page) => page.pageNumber),
      (pageNumber, imageUrl) => {
        if (!cancelled) setThumbs((current) => ({ ...current, [pageNumber]: imageUrl }));
      }
    )
      .catch(() => {
        // A page that could not be drawn simply is not previewed.
      })
      .finally(() => {
        if (!cancelled) setThumbsDone(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, pdfUrl, pages]);

  const toggle = (pageNumber) =>
    setSelected((current) =>
      current.includes(pageNumber) ? current.filter((n) => n !== pageNumber) : [...current, pageNumber]
    );

  const chosen = pages.filter((p) => selected.includes(p.pageNumber)).map((p) => p.pageNumber);

  // Only pages that carry a real picture are previewed, so the preview never
  // shows (or prints) a blank sheet.
  const shown = pages.filter((p) => p.imageUrl || thumbs[p.pageNumber]);
  const shownSelected = shown.filter((p) => selected.includes(p.pageNumber)).length;

  const runPrint = async (list) => {
    if (!list.length || printing) return;
    setPrinting(true);
    setError("");
    const onProgress = (page, total) => setProgress({ page, total });
    try {
      if (book) {
        await printColoringBook(book, pdfUrl, onProgress, list);
      } else {
        await printPdfPages(pdfUrl, { pages: list, onProgress });
      }
      setZoomPage(null);
      onOpenChange(false);
    } catch {
      setError("The print dialog could not open. Open the PDF and print it from there.");
    } finally {
      setPrinting(false);
      setProgress(null);
    }
  };

  const handlePrint = () => runPrint(chosen);

  // Printing from the enlarged page prints just that page.
  const printZoomedPage = () => {
    if (zoomPage == null) return;
    runPrint([zoomPage]);
  };

  const zoomedPage = zoomPage == null ? null : pages.find((p) => p.pageNumber === zoomPage);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* One column that never scrolls as a whole: the pages scroll inside it,
          so the Print button always stays visible, on a phone too. */}
      <DialogContent className="!flex max-w-3xl max-h-[92dvh] flex-col gap-3 overflow-hidden p-4 sm:p-6">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle>Choose the pages to print</DialogTitle>
          <DialogDescription>
            {title ? `${title} · ` : ""}
            {loading
              ? "Getting the colouring pages ready…"
              : `${shownSelected} of ${shown.length || pages.length} pages selected`}
          </DialogDescription>
        </DialogHeader>

        {!loading && shown.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected(shown.map((p) => p.pageNumber))}
              className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold hover:border-primary/40"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold hover:border-primary/40"
            >
              Clear
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {loading || (!thumbsDone && !shown.length) ? (
            <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading pages…
            </div>
          ) : shown.length ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-5">
              {shown.map((page) => {
                const on = selected.includes(page.pageNumber);
                return (
                  <div key={page.pageNumber} className="relative">
                    <button
                      type="button"
                      onClick={() => toggle(page.pageNumber)}
                      aria-pressed={on}
                      aria-label={`Page ${page.pageNumber}${on ? ", selected" : ""}`}
                      className={`relative block aspect-[3/4] w-full overflow-hidden rounded-xl border-2 bg-muted transition ${
                        on ? "border-primary ring-2 ring-primary/25" : "border-border hover:border-primary/40"
                      }`}
                    >
                      <Image
                        src={page.imageUrl || thumbs[page.pageNumber]}
                        alt={`Coloring page ${page.pageNumber}`}
                        fittingType="fit"
                        loading="lazy"
                        className="h-full w-full"
                      />
                      <span className="absolute bottom-1 left-1 rounded bg-card/90 px-1.5 text-[11px] font-semibold text-foreground">
                        {page.pageNumber}
                      </span>
                      {on && (
                        <span className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-primary-foreground">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                    {/* Look closely at this page before printing it. */}
                    <button
                      type="button"
                      onClick={() => setZoomPage(page.pageNumber)}
                      aria-label={`Look closely at page ${page.pageNumber}`}
                      className="absolute bottom-1 right-1 inline-flex items-center justify-center rounded-md bg-card/90 p-1.5 text-foreground shadow-sm hover:bg-card"
                    >
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No page pictures were found for this book yet.
            </p>
          )}
        </div>

        {error && (
          <p className="shrink-0 text-sm font-semibold text-destructive">{error}</p>
        )}

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {printing && progress ? (
              `Preparing page ${progress.page} of ${progress.total}…`
            ) : (
              <>
                Only the pages you tick will print.{" "}
                <Link
                  to="/printing-help"
                  onClick={() => onOpenChange(false)}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  Printing help
                </Link>
              </>
            )}
          </p>
          <div className="flex w-full gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="min-h-[44px] flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:border-primary/40 sm:flex-none"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!chosen.length || printing}
              aria-busy={printing}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
            >
              {printing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Printer className="h-4 w-4" aria-hidden="true" />
              )}
              {printing ? "Opening print…" : `Print ${chosen.length} page${chosen.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>

        {/* The enlarged page, with its own print button. */}
        <ColoringPageZoom
          open={zoomPage != null}
          onOpenChange={(next) => !next && setZoomPage(null)}
          pageNumber={zoomPage || 1}
          imageUrl={zoomedPage ? zoomedPage.imageUrl || thumbs[zoomedPage.pageNumber] : null}
          onPrintPage={printZoomedPage}
          printing={printing}
        />
      </DialogContent>
    </Dialog>
  );
}