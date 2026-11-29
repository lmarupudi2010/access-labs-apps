import React, { useState } from "react";
import { Printer, Loader2 } from "lucide-react";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import { printColoringBook } from "@/lib/printColoringBook";

// A one-click Print for a coloring book, wherever it is listed: it opens the
// print dialog at the book's first colouring page.
export default function ColoringPrintButton({ book, className = "" }) {
  const { pdfUrl } = useColoringBookPdf(book);
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null);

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

  return (
    <button
      type="button"
      onClick={handlePrint}
      disabled={printing}
      aria-busy={printing}
      title="Opens the print dialog at the first colouring page"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/15 transition-colors disabled:cursor-wait ${className}`}
    >
      {printing ? (
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
      ) : (
        <Printer className="w-4 h-4" aria-hidden="true" />
      )}
      {printing ? (progress ? `${progress.page}/${progress.total}` : "Preparing…") : "Print"}
    </button>
  );
}