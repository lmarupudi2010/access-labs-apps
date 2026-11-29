import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Printer, HelpCircle, Loader2 } from "lucide-react";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import ColoringPagePicker from "@/components/books/ColoringPagePicker";
import ColoringPagesGrid from "@/components/books/ColoringPagesGrid";
import { printColoringBook } from "@/lib/printColoringBook";

// The two things a coloring book offers: download the printable PDF, or tick the
// colouring pages you want and print them — the print dialog opens straight away
// with only those pages. No read-along, no narration.
export default function ColoringBookActions({ book, compact = false }) {
  const { pdfUrl, loading } = useColoringBookPdf(book);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pages, setPages] = useState([]);
  const [selected, setSelected] = useState([]);
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null);

  const base = compact
    ? "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors"
    : "inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-semibold transition-colors";
  const icon = compact ? "w-4 h-4" : "w-5 h-5";

  // Once the pages are listed, the ticked ones are printed. Before they arrive
  // the print engine sends every colouring page, skipping the front matter.
  const loaded = pages.length > 0;
  const chosen = loaded ? selected : undefined;

  const handlePrint = async () => {
    if (printing || (loaded && !selected.length)) return;
    setPrinting(true);
    setProgress(null);
    try {
      await printColoringBook(book, pdfUrl, (page, total) => setProgress({ page, total }), chosen);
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
      : `${progress.page}/${progress.total}`
    : loaded
      ? `Print ${selected.length} page${selected.length === 1 ? "" : "s"}`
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
            className={`${base} bg-primary text-primary-foreground hover:bg-primary/90 soft-shadow`}
          >
            <Download className={icon} /> Download PDF
          </a>
        )}
        <button
          type="button"
          onClick={compact ? () => setPickerOpen(true) : handlePrint}
          disabled={printing || (loaded && !selected.length)}
          aria-busy={printing}
          title={compact ? "Choose the pages, then print" : "Prints the pages ticked below"}
          className={`${base} bg-card border border-border text-foreground hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {printing ? (
            <Loader2 className={`${icon} animate-spin`} aria-hidden="true" />
          ) : (
            <Printer className={icon} aria-hidden="true" />
          )}
          {printLabel}
        </button>
        <Link
          to="/printing-help"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline underline-offset-4 hover:no-underline"
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" /> Printing help
        </Link>
      </div>

      {!compact && (
        <ColoringPagesGrid
          book={book}
          pdfUrl={pdfUrl}
          selected={selected}
          onSelectedChange={setSelected}
          onPagesLoaded={(list) => {
            setPages(list);
            setSelected(list.map((p) => p.pageNumber));
          }}
        />
      )}

      {!loading && !pdfUrl && (
        <p className="text-xs text-muted-foreground">
          The printable PDF for this book is coming soon. The pages can still be printed.
        </p>
      )}

      {compact && (
        <ColoringPagePicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          book={book}
          pdfUrl={pdfUrl}
          title={book?.title}
        />
      )}
    </div>
  );
}