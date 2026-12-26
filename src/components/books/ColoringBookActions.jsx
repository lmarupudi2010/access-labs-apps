import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Printer, HelpCircle, Loader2, Palette } from "lucide-react";
import { coloringPagePath } from "@/lib/coloringPageId";
import ColoringPageQr from "@/components/coloring/qr/ColoringPageQr";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import ColoringPagePicker from "@/components/books/ColoringPagePicker";
import ColoringPagesGrid from "@/components/books/ColoringPagesGrid";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import ColoringBookBuyButton from "@/components/books/ColoringBookBuyButton";
import { printColoringBook } from "@/lib/printColoringBook";
import { isActivityType } from "@/lib/bookType";

// The two things a printable book offers: download the PDF, or tick the pages you
// want and print them — the print dialog opens straight away with only those
// pages. No read-along, no narration. A visitor the server doesn't allow to
// download the book sees and prints its sample pages only.
export default function ColoringBookActions({ book, compact = false }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  // The compact row on a shelf asks for the PDF only once its page chooser opens.
  const { pdfUrl, loading, error, source, isSample } = useColoringBookPdf(book, { withFile: !compact || pickerOpen });
  // An activity workbook's pages are activity pages, not colouring pages.
  const noun = isActivityType(book) ? "activity page" : "coloring page";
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
    if (loading || error || printing || (loaded && !selected.length)) return;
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

  const printLabel = loading ? "Loading PDF…" : printing
    ? compact || !progress
      ? "Preparing…"
      : `${progress.page}/${progress.total}`
    : isActivityType(book)
      ? "Print"
      : "Print coloring";

  return (
    <div className="space-y-2">
      <div className={`flex flex-wrap items-center ${compact ? "gap-2" : "gap-3"}`}>
        {source && (
          <ProtectedDownloadButton
            kind={source.kind}
            id={source.id}
            title={book?.title}
            label="Download PDF"
            icon={<Download className={icon} />}
            className={`${base} bg-primary text-primary-foreground hover:bg-primary/90 soft-shadow disabled:opacity-60`}
          />
        )}
        {!compact && (
          <ColoringBookBuyButton
            book={book}
            iconClass={icon}
            className={`${base} bg-coral text-coral-foreground hover:bg-coral/90 soft-shadow`}
          />
        )}
        <button
          type="button"
          onClick={compact ? () => setPickerOpen(true) : handlePrint}
          disabled={loading || !!error || printing || (loaded && !selected.length)}
          aria-busy={loading || printing}
          title={compact ? "Choose the pages, then print" : "Prints the pages ticked below"}
          className={`${base} bg-card border border-border text-foreground hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {loading || printing ? (
            <Loader2 className={`${icon} animate-spin`} aria-hidden="true" />
          ) : (
            <Printer className={icon} aria-hidden="true" />
          )}
          {printLabel}
        </button>
        {(pages.length > 0 || pdfUrl) && (
          <Link
            to={coloringPagePath(book.id, pages[0]?.pageNumber || 1)}
            className={`${base} bg-accent text-accent-foreground hover:bg-accent/90`}
          >
            <Palette className={icon} /> Color online
          </Link>
        )}
        <Link
          to="/printing-help"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline underline-offset-4 hover:no-underline"
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" /> Printing help
        </Link>
      </div>

      {!compact && pages[0]?.pageNumber ? (
        <ColoringPageQr book={book} pageNumber={pages[0].pageNumber} />
      ) : null}

      {isSample && !loading && (
        <p className="text-sm text-muted-foreground">Showing the sample pages. The whole book prints with Family Plus or a purchase.</p>
      )}

      {error && <p role="alert" className="text-sm text-destructive">The PDF could not be loaded. Refresh this page to try again.</p>}

      {!loading && !error && !compact && (
        <ColoringPagesGrid
          book={book}
          pdfUrl={pdfUrl}
          noun={noun}
          selected={selected}
          onSelectedChange={setSelected}
          onPagesLoaded={(list) => {
            setPages(list);
            setSelected(list.map((p) => p.pageNumber));
          }}
        />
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