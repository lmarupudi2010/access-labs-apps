import { base44 } from "@/api/base44Client";
import { firstActivityPage, printPageImages, printPdfPages } from "@/lib/printColoringPdf";

// Print a coloring book from its first colouring page: the printable PDF when
// the title has one, otherwise the book's own page pictures.
export async function printColoringBook(book, pdfUrl, onProgress) {
  let pages = [];
  try {
    const res = await base44.functions.invoke("getBookSpreads", { bookId: book.id });
    pages = res?.data?.spreads || [];
  } catch {
    // No page list: the PDF still prints, skipping its front matter itself.
    pages = [];
  }

  if (pdfUrl) {
    return printPdfPages(pdfUrl, {
      startPage: pages.length ? firstActivityPage(pages) : undefined,
      onProgress,
    });
  }

  const startPage = firstActivityPage(pages);
  const images = pages
    .filter((p) => (p.pageNumber || 0) >= startPage && p.illustrationUrl)
    .map((p) => p.illustrationUrl);
  return printPageImages(images, { onProgress });
}