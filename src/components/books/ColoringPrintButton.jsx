import React, { useState } from "react";
import { Printer } from "lucide-react";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import ColoringPagePicker from "@/components/books/ColoringPagePicker";

// A one-click Print for a coloring book, wherever it is listed: it opens the
// page chooser, and the print dialog follows straight away.
export default function ColoringPrintButton({ book, className = "" }) {
  const { pdfUrl, locked } = useColoringBookPdf(book);
  const [pickerOpen, setPickerOpen] = useState(false);
  // A paid book this reader has not bought has no PDF to print from here.
  if (locked) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        title="Choose the pages, then print"
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/15 transition-colors ${className}`}
      >
        <Printer className="w-4 h-4" aria-hidden="true" />
        Print coloring
      </button>
      <ColoringPagePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        book={book}
        pdfUrl={pdfUrl}
        title={book?.title}
      />
    </>
  );
}