import { base44 } from "@/api/base44Client";
import { coloringShortUrl } from "@/lib/coloringQr";
import { firstActivityPage, printPageImages, printPdfPages } from "@/lib/printColoringPdf";
import { printWidthFor } from "@/lib/printResolution";

// Print a coloring book. `pageNumbers` prints exactly those pages (the ones
// picked in the page chooser); without a list the printable PDF prints from its
// first colouring page, or the book's own page pictures do.
export async function printColoringBook(book, pdfUrl, onProgress, pageNumbers) {
  if (pdfUrl) {
    return printPdfPages(pdfUrl, {
      pages: pageNumbers,
      onProgress,
      printWidth: printWidthFor(book),
      qrForPage: (pageNumber) => coloringShortUrl(book, pageNumber),
    });
  }

  let pages = [];
  try {
    const res = await base44.functions.invoke("getBookSpreads", { bookId: book.id });
    pages = res?.data?.spreads || [];
  } catch {
    pages = [];
  }

  const wanted = new Set(pageNumbers || []);
  const startPage = firstActivityPage(pages);
  const images = pages
    .filter((p) => p.illustrationUrl && (wanted.size ? wanted.has(p.pageNumber) : (p.pageNumber || 0) >= startPage))
    .map((p) => p.illustrationUrl);
  return printPageImages(images, { onProgress });
}