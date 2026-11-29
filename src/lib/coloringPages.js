import * as pdfjsLib from "pdfjs-dist";
import { base44 } from "@/api/base44Client";
import { detectStartPage, firstActivityPage } from "@/lib/printColoringPdf";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// The pages a coloring book can print, in order: the book's own illustrated
// pages when it has them, otherwise the pages of its printable PDF. The cover
// and the front matter are left out, so the first page listed is the first page
// to colour in.
export async function loadColoringPages({ book, pdfUrl } = {}) {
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

  if (!pdfUrl) return [];

  const pdf = await pdfjsLib.getDocument({ url: pdfUrl }).promise;
  const start = await detectStartPage(pdf);
  const pages = [];
  for (let n = start; n <= pdf.numPages; n++) pages.push({ pageNumber: n, imageUrl: null });
  return pages;
}