import React, { useState } from "react";
import { Download, Printer, Loader2 } from "lucide-react";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import { printColoringPdf } from "@/lib/printColoringPdf";

// The only two actions a coloring book offers: download the printable PDF, or
// send its pages straight to the printer. No read-along, no narration.
export default function ColoringBookActions({ book, compact = false }) {
  const { pdfUrl, loading } = useColoringBookPdf(book);
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null);

  if (!loading && !pdfUrl) {
    return <p className="text-sm text-muted-foreground">The printable PDF for this book is coming soon.</p>;
  }

  const base = compact
    ? "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors"
    : "inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-semibold transition-colors";
  const icon = compact ? "w-4 h-4" : "w-5 h-5";
  const disabled = !pdfUrl || printing ? " opacity-60 pointer-events-none" : "";

  // Opens the print dialog on the book's own pages. If the pages cannot be
  // prepared (a blocked download, for instance) the PDF is opened instead, so
  // a grown-up can still print it from the viewer.
  const handlePrint = async () => {
    if (!pdfUrl || printing) return;
    setPrinting(true);
    setProgress(null);
    try {
      await printColoringPdf(pdfUrl, (page, total) => setProgress({ page, total }));
    } catch {
      window.open(pdfUrl, "_blank", "noopener,noreferrer");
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
        <a
          href={pdfUrl || undefined}
          download
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!pdfUrl || printing}
          className={`${base} bg-primary text-primary-foreground hover:bg-primary/90 soft-shadow${disabled}`}
        >
          <Download className={icon} /> Download PDF
        </a>
        <button
          type="button"
          onClick={handlePrint}
          disabled={!pdfUrl || printing}
          aria-busy={printing}
          title="Opens the print dialog with this book's coloring pages"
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
          Getting the coloring pages ready to print…
        </p>
      )}
    </div>
  );
}