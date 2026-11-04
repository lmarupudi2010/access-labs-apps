import React from "react";
import { Download, Printer } from "lucide-react";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";

// The only two actions a coloring book offers: download the printable PDF, or
// open it ready to print. No read-along, no narration.
export default function ColoringBookActions({ book, compact = false }) {
  const { pdfUrl, loading } = useColoringBookPdf(book);

  if (!loading && !pdfUrl) {
    return <p className="text-sm text-muted-foreground">The printable PDF for this book is coming soon.</p>;
  }

  const base = compact
    ? "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors"
    : "inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-semibold transition-colors";
  const icon = compact ? "w-4 h-4" : "w-5 h-5";
  const disabled = !pdfUrl ? " opacity-60 pointer-events-none" : "";

  return (
    <div className={`flex flex-wrap items-center ${compact ? "gap-2" : "gap-3"}`}>
      <a
        href={pdfUrl || undefined}
        download
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!pdfUrl}
        className={`${base} bg-primary text-primary-foreground hover:bg-primary/90 soft-shadow${disabled}`}
      >
        <Download className={icon} /> Download PDF
      </a>
      <a
        href={pdfUrl || undefined}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!pdfUrl}
        title="Opens the PDF ready to print"
        className={`${base} bg-card border border-border text-foreground hover:border-primary/40${disabled}`}
      >
        <Printer className={icon} /> Print
      </a>
    </div>
  );
}