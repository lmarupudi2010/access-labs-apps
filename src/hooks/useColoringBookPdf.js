import { useEffect, useState } from "react";
import { isColoringBook, loadColoringProducts, matchColoringProduct } from "@/lib/coloringBooks";

// The printable PDF for a coloring book: the downloadUrl of the DigitalProduct
// whose category is "Coloring Book" and whose title matches the book.
export default function useColoringBookPdf(book) {
  const coloring = isColoringBook(book);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [loading, setLoading] = useState(coloring);

  useEffect(() => {
    if (!coloring) {
      setPdfUrl(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const products = await loadColoringProducts().catch(() => []);
        const match = matchColoringProduct(book, products);
        if (!cancelled) setPdfUrl(match?.downloadUrl || null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [coloring, book?.slug, book?.title]);

  return { isColoring: coloring, pdfUrl, loading };
}