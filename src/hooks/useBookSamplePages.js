import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import { isPrintableType } from "@/lib/bookType";
import { renderPdfSamples } from "@/lib/pdfThumbs";

// The three sample pages of one book, from the server's own rules: a story's
// opening, middle and later pages, a printable's first three picture pages, or
// one page from each of three stories in a collection. A printable whose pages
// live only in its PDF gets three of the PDF's own pages instead, so the block
// never sits on a spinner and never shows an empty box.
export default function useBookSamplePages(book) {
  const [spreads, setSpreads] = useState(null);
  const [error, setError] = useState(false);
  const [needsPdf, setNeedsPdf] = useState(false);
  const printable = isPrintableType(book);
  const { pdfUrl } = useColoringBookPdf(book);

  useEffect(() => {
    if (!book?.id) return undefined;
    let cancelled = false;
    setSpreads(null);
    setError(false);
    setNeedsPdf(false);
    base44.functions
      .invoke("getBookPreview", { bookId: book.id })
      .then((res) => {
        if (cancelled) return;
        const list = (res?.data && res.data.spreads) || [];
        setNeedsPdf(!!(res?.data && res.data.needsPdf));
        setSpreads(list);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setSpreads([]);
      });
    return () => {
      cancelled = true;
    };
  }, [book?.id]);

  // No page pictures at all: draw three pages of the book's own PDF.
  useEffect(() => {
    if (!needsPdf || !pdfUrl) return undefined;
    let cancelled = false;
    setSpreads(null);
    renderPdfSamples(pdfUrl, { count: 3 })
      .then((pages) => {
        if (!cancelled) setSpreads(pages);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setSpreads([]);
      });
    return () => {
      cancelled = true;
    };
  }, [needsPdf, pdfUrl]);

  return {
    spreads,
    loading: spreads === null,
    error,
    pdfUrl: printable ? pdfUrl : null,
    printable,
  };
}