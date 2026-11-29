import { base44 } from "@/api/base44Client";
import { printPageImages, printPdfPages } from "@/lib/printColoringPdf";

// A coloring book's first pages are the cover, the title and copyright page,
// the "this book belongs to" page and the how-to pages. Nobody wants those on
// paper, so printing starts at the first page to colour or draw on.
const FRONT_MATTER = [
  /copyright/i,
  /all rights reserved/i,
  /written and created/i,
  /created by/i,
  /published by/i,
  /isbn/i,
  /belongs to/i,
  /in this book/i,
  /what is in this book/i,
  /coloring tips/i,
  /how each picture works/i,
  /get ready to draw/i,
];

const plain = (value) =>
  String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// The page number of the first page to print: the first page that is neither
// the cover nor one of the pages listed above.
export function firstActivityPage(pages) {
  const sorted = [...(pages || [])].sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
  if (!sorted.length) return 1;
  for (let i = 0; i < sorted.length; i++) {
    const text = plain(sorted[i].pageText);
    if (i === 0 || FRONT_MATTER.some((re) => re.test(text))) continue;
    return sorted[i].pageNumber;
  }
  return sorted[0].pageNumber;
}

// Print a coloring book from its first colouring page: the printable PDF when
// the title has one, otherwise the book's own page pictures.
export async function printColoringBook(book, pdfUrl, onProgress) {
  let pages = [];
  try {
    const res = await base44.functions.invoke("getBookSpreads", { bookId: book.id });
    pages = res?.data?.spreads || [];
  } catch {
    // No page list: the whole PDF is still printable.
    pages = [];
  }

  const startPage = firstActivityPage(pages);
  if (pdfUrl) return printPdfPages(pdfUrl, { startPage, onProgress });

  const images = pages
    .filter((p) => (p.pageNumber || 0) >= startPage && p.illustrationUrl)
    .map((p) => p.illustrationUrl);
  return printPageImages(images, { onProgress });
}