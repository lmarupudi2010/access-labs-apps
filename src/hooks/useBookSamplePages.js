import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import { isPrintableType } from "@/lib/bookType";
import { renderPdfSamples } from "@/lib/pdfThumbs";
import { sampleBlobUrl } from "@/lib/protectedDownloads";

// The three sample pages of one book, from the server's own rules: a story's
// opening, middle and later pages, a printable's three picture pages, or one
// page from each of three stories in a collection. A book whose pages carry no
// pictures at all gets three pages of its own Complete PDF instead, so the block
// never sits on a spinner and never shows an empty box.
export default function useBookSamplePages(book) {
  const [spreads, setSpreads] = useState(null);
  const [error, setError] = useState(false);
  const [needsPdf, setNeedsPdf] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [serverPdfUrl, setServerPdfUrl] = useState(null);
  const printable = isPrintableType(book);
  const { pdfUrl } = useColoringBookPdf(book, { withFile: needsPdf && answered && !serverPdfUrl });

  // The book's own Complete PDF, when the server hands one back, is the file the
  // browser can read; the linked printable's PDF is the fallback. A reader who
  // isn't entitled to the book gets its sample pages from the server instead
  // (pdfBase64), never the stored file's address.
  const pdfSource = serverPdfUrl || pdfUrl || null;

  useEffect(() => {
    if (!book?.id) return undefined;
    let cancelled = false;
    setSpreads(null);
    setError(false);
    setNeedsPdf(false);
    setAnswered(false);
    setServerPdfUrl(null);
    base44.functions
      .invoke("getBookPreview", { bookId: book.id })
      .then((res) => {
        if (cancelled) return;
        const data = res?.data || {};
        const list = data.spreads || [];
        setServerPdfUrl(String(data.pdfUrl || "").trim() || sampleBlobUrl({ pdfBase64: data.pdfBase64 }) || null);
        setNeedsPdf(!!data.needsPdf);
        if (!data.needsPdf) setSpreads(list);
        setAnswered(true);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setSpreads([]);
        setAnswered(true);
      });
    return () => {
      cancelled = true;
    };
  }, [book?.id]);

  // No page pictures at all: draw three pages of the book's own PDF.
  useEffect(() => {
    if (!needsPdf || !answered) return undefined;
    if (!pdfSource) {
      // There is no PDF to draw from, so the block says so instead of waiting.
      setSpreads([]);
      return undefined;
    }
    let cancelled = false;
    setSpreads(null);
    renderPdfSamples(pdfSource, { count: 3, title: book?.title })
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
  }, [needsPdf, answered, pdfSource]);

  return {
    spreads,
    loading: spreads === null,
    error,
    pdfUrl: pdfSource,
    printable,
  };
}