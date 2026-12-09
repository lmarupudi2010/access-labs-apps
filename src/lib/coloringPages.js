import * as pdfjsLib from "pdfjs-dist";
import { base44 } from "@/api/base44Client";
import { detectLastPage, detectStartPage, firstActivityPage } from "@/lib/printColoringPdf";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// The chooser and printer use the same source and page numbers. A published
// PDF takes priority; illustrated book pages are used only when no PDF exists.
export async function loadColoringPages({ book, pdfUrl } = {}) {
  if (pdfUrl) {
    const pdf = await pdfjsLib.getDocument({ url: pdfUrl }).promise;
    try {
      const start = await detectStartPage(pdf);
      const end = await detectLastPage(pdf, start);
      return Array.from({ length: end - start + 1 }, (_, index) => ({
        pageNumber: start + index, imageUrl: null,
      }));
    } finally {
      await pdf.destroy();
    }
  }
  if (book?.id) {
    try {
      const res = await base44.functions.invoke("getBookSpreads", { bookId: book.id });
      const spreads = res?.data?.spreads || [];
      if (spreads.length) {
        const start = firstActivityPage(spreads);
        return spreads
          .filter((p) => (p.pageNumber || 0) >= start && p.illustrationUrl)
          .map((p) => ({ pageNumber: p.pageNumber, imageUrl: p.illustrationUrl }));
      }
    } catch {
      // Fall through to the PDF's own pages.
    }
  }

  return [];
}