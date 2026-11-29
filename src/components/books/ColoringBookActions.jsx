import React, { useState } from "react";
import { Download, Printer, Loader2 } from "lucide-react";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import { printColoringBook } from "@/lib/printColoringBook";

// The two things a coloring book offers: download the printable PDF, or send its
// colouring pages straight to the printer — starting at the first page to colour
// in, not the cover or the how-to pages. No read-along, no narration.
export default function ColoringBookActions({ book, compact = false }) {
  const { pdfUrl, loading } = useColoringBookPdf(book);
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null);

  const base = compact
    ? "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors"
    : "inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-semibold transition-colors";
  const icon = compact ? "w-4 h-4" : "w-5 h-5";
  const downloadDisabled = !pdfUrl || printing ? " opacity-60 pointer-events-none" : "";

  // Opens the print dialog on the book's own colouring pages. If the pages
  // cannot be prepared (a blocked download, for instance) the PDF is opened
  // instead, so a grown-up can still print it from the viewer.
  const handlePrint = async () => {
    if (printing) return;
    setPrinting(true);
    setProgress(null);
    try {
      await printColoringBook(book, pdfUrl, (page, total) => setProgress({ page, total }));
    } catch {
      if (pdfUrl) window.open(pdfUrl, "_blank", "noopener,noreferrer");
    } finally {
      setPrinting(false);
      setProgress(null);
    }
  };

  const printLabel = printing
    ? compact || !progress
      ? "Preparing…"
      : `Preparing page ${progress.page} of ${progress.total}…`
    : "Print";

  return (
    <div className="space-y-2">
      <div className={`flex flex-wrap items-center ${compact ? "gap-2" : "gap-3"}`}>
        {pdfUrl && (
          <a
            href={pdfUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={printing}
            className={`${base} bg-primary text-primary-foreground hover:bg-primary/90 soft-shadow${downloadDisabled}`}
          >
            <Download className={icon} /> Download PDF
          </a>
        )}
        <button
          type="button"
          onClick={handlePrint}
          disabled={loading || printing}
          aria-busy={printing}
          title="Opens the print dialog at the first colouring page"
          className={`${base} bg-card border border-border text-foreground hover:border-primary/40 disabled:cursor-wait`}
        >
          {printing ? (
            <Loader2 className={`${icon} animate-spin`} aria-hidden="true" />
          ) : (
            <Printer className={icon} aria-hidden="true" />
          )}
          {printLabel}
        </button>
      </div>
      {printing && (
        <p className="text-xs text-muted-foreground" role="status">
          Getting the colouring pages ready to print…
        </p>
      )}
      {!loading && !pdfUrl && !printing && (
        <p className="text-xs text-muted-foreground">
          The printable PDF for this book is coming soon. The pages can still be printed.
        </p>
      )}
    </div>
  );
}