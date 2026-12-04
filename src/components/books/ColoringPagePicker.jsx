import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Printer, Loader2, Check } from "lucide-react";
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

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    setProgress(null);
    setPages([]);
    setSelected([]);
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
    if (!open || !pdfUrl || !pages.length) return undefined;
    if (pages.some((page) => page.imageUrl)) return undefined;
    let cancelled = false;
    setThumbs({});
    renderPdfThumbnails(
      pdfUrl,
      pages.map((page) => page.pageNumber),
      (pageNumber, imageUrl) => {
        if (!cancelled) setThumbs((current) => ({ ...current, [pageNumber]: imageUrl }));
      }
    ).catch(() => {
      // The numbers stay as the labels; printing still uses the real pages.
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

  const handlePrint = async () => {
    if (!chosen.length || printing) return;
    setPrinting(true);
    setError("");
    const onProgress = (page, total) => setProgress({ page, total });
    try {
      if (book) {
        await printColoringBook(book, pdfUrl, onProgress, chosen);
      } else {
        await printPdfPages(pdfUrl, { pages: chosen, onProgress });
      }
      onOpenChange(false);
    } catch {
      setError("The print dialog could not open. Open the PDF and print it from there.");
    } finally {
      setPrinting(false);
      setProgress(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Choose the pages to print</DialogTitle>
          <DialogDescription>
            {title ? `${title} · ` : ""}
            {loading
              ? "Getting the colouring pages ready…"
              : `${selected.length} of ${pages.length} pages selected`}
          </DialogDescription>
        </DialogHeader>

        {!loading && pages.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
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
          </div>
        )}

        <div className="max-h-[52vh] overflow-y-auto pr-1">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading pages…
            </div>
          ) : pages.length ? (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {pages.map((page) => {
                const on = selected.includes(page.pageNumber);
                return (
                  <button
                    key={page.pageNumber}
                    type="button"
                    onClick={() => toggle(page.pageNumber)}
                    aria-pressed={on}
                    aria-label={`Page ${page.pageNumber}${on ? ", selected" : ""}`}
                    className={`relative aspect-[3/4] overflow-hidden rounded-xl border-2 bg-muted transition ${
                      on ? "border-primary ring-2 ring-primary/25" : "border-border hover:border-primary/40"
                    }`}
                  >
                    {page.imageUrl || thumbs[page.pageNumber] ? (
                      <Image
                        src={page.imageUrl || thumbs[page.pageNumber]}
                        alt={`Coloring page ${page.pageNumber}`}
                        fittingType="fit"
                        loading="lazy"
                        className="h-full w-full"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-2xl font-bold text-muted-foreground">
                        {page.pageNumber}
                      </span>
                    )}
                    <span className="absolute bottom-1 left-1 rounded bg-card/90 px-1.5 text-[11px] font-semibold text-foreground">
                      {page.pageNumber}
                    </span>
                    {on && (
                      <span className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-primary-foreground">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No printable pages were found for this book yet.
            </p>
          )}
        </div>

        {error && <p className="text-sm font-semibold text-destructive">{error}</p>}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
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
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:border-primary/40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!chosen.length || printing}
              aria-busy={printing}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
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
      </DialogContent>
    </Dialog>
  );
}