import { pickSamplePages } from "@/lib/printColoringPdf";
import { openPdf } from "@/lib/pdfPageRender";

// Page pictures drawn from a printable PDF, for the book page and the page
// chooser. One document is opened per run and each page is released as soon as
// its picture is drawn, so a long workbook does not fill the memory.

async function drawPage(pdf, pageNumber, width) {
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(3, width / base.width) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
  const url = canvas.toDataURL("image/jpeg", 0.85);
  canvas.width = 0;
  canvas.height = 0;
  page.cleanup();
  return url;
}

// Three sample pages spread through the book: the first page to colour, one about
// half way through and one near the end. The first sample starts at the first
// page after the front matter, so the cover, title and belongs-to pages are never
// picked even when the PDF carries no text to read them from.
export async function renderPdfSamples(url, { count = 3, width = 900, title = "" } = {}) {
  const pdf = await openPdf(url);
  try {
    const numbers = await pickSamplePages(pdf, count, { title });
    const pages = [];
    for (const pageNumber of numbers.slice(0, count)) {
      pages.push({ pageNumber, illustrationUrl: await drawPage(pdf, pageNumber, width) });
    }
    return pages;
  } finally {
    await pdf.destroy();
  }
}
