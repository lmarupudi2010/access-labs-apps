import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Printer, HelpCircle } from "lucide-react";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import ColoringPagePicker from "@/components/books/ColoringPagePicker";
import ColoringPagesPreview from "@/components/books/ColoringPagesPreview";

// The two things a coloring book offers: download the printable PDF, or pick the
// colouring pages you want and print them — the print dialog opens straight away
// with only those pages. No read-along, no narration.
export default function ColoringBookActions({ book, compact = false }) {
  const { pdfUrl, loading } = useColoringBookPdf(book);
  const [pickerOpen, setPickerOpen] = useState(false);

  const base = compact
    ? "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors"
    : "inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-semibold transition-colors";
  const icon = compact ? "w-4 h-4" : "w-5 h-5";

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
          onClick={() => setPickerOpen(true)}
          title="Choose the pages, then print"
          className={`${base} bg-card border border-border text-foreground hover:border-primary/40`}
        >
          <Printer className={icon} aria-hidden="true" />
          Print
        </button>
        <Link
          to="/printing-help"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline underline-offset-4 hover:no-underline"
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" /> Printing help
        </Link>
      </div>
      {!compact && !loading && <ColoringPagesPreview book={book} pdfUrl={pdfUrl} />}
      {!loading && !pdfUrl && (
        <p className="text-xs text-muted-foreground">
          The printable PDF for this book is coming soon. The pages can still be printed.
        </p>
      )}
      <ColoringPagePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        book={book}
        pdfUrl={pdfUrl}
        title={book?.title}
      />
    </div>
  );
}