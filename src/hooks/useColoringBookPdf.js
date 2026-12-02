import { useEffect, useState } from "react";
import { isColoringBook, loadColoringProducts, matchColoringProduct } from "@/lib/coloringBooks";
import { findBookPrintable } from "@/lib/bookPrintable";

// The printable PDF for a printable book, in the order the site can find one:
// the book's own published Printable record (the sheet the Print buttons use),
// then the DigitalProduct whose category is "Coloring Book" and whose title
// matches the book.
export default function useColoringBookPdf(book) {
  const coloring = isColoringBook(book);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [printable, setPrintable] = useState(null);
  const [loading, setLoading] = useState(coloring);

  useEffect(() => {
    if (!coloring) {
      setPdfUrl(null);
      setPrintable(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const [products, sheet] = await Promise.all([
          loadColoringProducts().catch(() => []),
          findBookPrintable(book).catch(() => null),
        ]);
        const match = matchColoringProduct(book, products);
        if (cancelled) return;
        setPrintable(sheet);
        setPdfUrl(
          String(sheet?.downloadUrl || "").trim() || String(match?.downloadUrl || "").trim() || null
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [coloring, book?.id, book?.slug, book?.title]);

  return { isColoring: coloring, pdfUrl, printable, loading };
}