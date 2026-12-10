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
import { loadColoringPages } from "@/lib/coloringPages";
import { listBatch } from "@/lib/pdfPageBatch";
import usePdfPageImages from "@/hooks/usePdfPageImages";
import { PageBatchControls } from "@/components/printables/PdfPageBatch";
import { printColoringBook } from "@/lib/printColoringBook";
import { printPdfPages } from "@/lib/printColoringPdf";

// The page chooser that opens the moment Print is picked: tick the pages you
// want, and the system print dialog opens straight away with just those pages.
export default function ColoringPagePicker({ open, onOpenChange, book, pdfUrl, title }) {
  const [pages, setPages] = useState([]);
  const [batch, setBatch] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState([]);
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  // True once the visible batch has been drawn (or could not be drawn).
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
    setBatch(0);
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

  const view = listBatch(pages, batch);
  const fromPdf = open && Boolean(pdfUrl) && pages.length > 0 && pages.every((page) => !page.imageUrl);
  const { frameRef, images, status } = usePdfPageImages(
    fromPdf ? pdfUrl : "",
    fromPdf ? view.items.map((page) => page.pageNumber) : [],
    "grid"
  );
  const thumbs = Object.fromEntries(images.map((page) => [page.pageNumber, page.imageUrl]));

  useEffect(() => {
    if (!open || !pages.length) return;
    if (!fromPdf) {
      setThumbsDone(true);
      return;
    }
    if (status === "ready" || status === "error") setThumbsDone(true);
  }, [open, pages.length, fromPdf, status]);

  const toggle = (pageNumber) =>
    setSelected((current) =>
      current.includes(pageNumber) ? current.filter((n) => n !== pageNumber) : [...current, pageNumber]
    );

  const chosen = pages.filter((p) => selected.includes(p.pageNumber)).map((p) => p.pageNumber);

  // The open batch is what gets drawn. Pages outside it stay selected for
  // printing, but their pictures are not loaded yet.
  const visible = view.items;
  const shownSelected = selected.length;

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
      <DialogContent className="!flex max-w-5xl max-h-[92dvh] flex-col gap-3 overflow-hidden p-4 sm:p-6">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle>Choose the pages to print</DialogTitle>
          <DialogDescription>
            {title ? `${title} · ` : ""}
            {loading
              ? "Getting the colouring pages ready…"
              : `${shownSelected} of ${pages.length} pages selected`}
          </DialogDescription>
        </DialogHeader>

        {!loading && pages.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected(pages.map((p) => p.pageNumber))}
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
            <PageBatchControls
              start={visible[0]?.pageNumber}
              end={visible[visible.length - 1]?.pageNumber}
              total={pages[pages.length - 1]?.pageNumber || pages.length}
              hasPrevious={view.hasPrevious}
              hasNext={view.hasNext}
              onPrevious={() => setBatch((value) => value - 1)}
              onNext={() => setBatch((value) => value + 1)}
            />
          </div>
        )}

        <div ref={frameRef} className="min-h-0 flex-1 overflow-y-auto pr-1">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading pages…
            </div>
          ) : visible.length ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {visible.map((page) => {
                const on = selected.includes(page.pageNumber);
                const image = page.imageUrl || thumbs[page.pageNumber];
                return (
                  <div key={page.pageNumber} className="relative">
                    <button
                      type="button"
                      onClick={() => toggle(page.pageNumber)}
                      aria-pressed={on}
                      aria-label={`Page ${page.pageNumber}${on ? ", selected" : ""}`}
                      className={`relative block w-full overflow-hidden rounded-xl border-2 bg-white transition ${
                        on ? "border-primary ring-2 ring-primary/25" : "border-border hover:border-primary/40"
                      }`}
                    >
                      {image ? (
                        <img
                          src={image}
                          alt={`Coloring page ${page.pageNumber}`}
                          className="h-auto w-full"
                          decoding="async"
                        />
                      ) : (
                        <span className="flex aspect-[3/4] w-full items-center justify-center text-sm font-semibold text-muted-foreground">
                          {thumbsDone && status === "error" ? "Page unavailable" : "Opening…"}
                        </span>
                      )}
                      <span className="absolute bottom-2 left-2 rounded bg-card/90 px-1.5 text-xs font-semibold text-foreground">
                        {page.pageNumber}
                      </span>
                      {on && (
                        <span className="absolute right-2 top-2 rounded-full bg-primary p-0.5 text-primary-foreground">
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                    {/* Look closely at this page before printing it. */}
                    <button
                      type="button"
                      onClick={() => setZoomPage(page.pageNumber)}
                      aria-label={`Look closely at page ${page.pageNumber}`}
                      className="absolute bottom-2 right-2 inline-flex items-center justify-center rounded-md bg-card/90 p-1.5 text-foreground shadow-sm hover:bg-card"
                    >
                      <Maximize2 className="h-4 w-4" aria-hidden="true" />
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