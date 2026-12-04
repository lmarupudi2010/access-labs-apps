import * as pdfjsLib from "pdfjs-dist";
import { detectStartPage } from "@/lib/printColoringPdf";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// Page pictures drawn from a printable PDF, for the book page and the page
// chooser. One document is opened per run and each page is released as soon as
// its picture is drawn, so a long workbook does not fill the memory.

async function drawPage(pdf, pageNumber, width) {
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(2, width / base.width) });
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

// Three sample pages spread through the book — about 15, 50 and 80 percent of
// the way in — so the first sample is past the cover, the title page and the
// belongs-to page even when the PDF carries no text to read them from.
export async function renderPdfSamples(url, { count = 3, width = 900 } = {}) {
  const pdf = await pdfjsLib.getDocument({ url }).promise;
  try {
    const start = await detectStartPage(pdf);
    const span = pdf.numPages - start;
    const fractions = [0.15, 0.5, 0.8];
    const numbers = [];
    for (let i = 0; i < count; i += 1) {
      const fraction = fractions[i] ?? 0.5;
      const pageNumber = Math.min(pdf.numPages, start + Math.round(span * fraction));
      if (pageNumber >= start && !numbers.includes(pageNumber)) numbers.push(pageNumber);
    }
    for (let n = start; numbers.length < count && n <= pdf.numPages; n += 1) {
      if (!numbers.includes(n)) numbers.push(n);
    }
    const pages = [];
    for (const pageNumber of numbers.slice(0, count)) {
      pages.push({ pageNumber, illustrationUrl: await drawPage(pdf, pageNumber, width) });
    }
    return pages;
  } finally {
    await pdf.destroy();
  }
}

// Thumbnails for every page of a printable PDF, drawn a few at a time so the
// chooser fills in quickly instead of one slow page after another.
export async function renderPdfThumbnails(url, pageNumbers, onEach, { width = 300, batch = 4 } = {}) {
  const pdf = await pdfjsLib.getDocument({ url }).promise;
  try {
    const list = (pageNumbers || []).filter((n) => n <= pdf.numPages);
    for (let i = 0; i < list.length; i += batch) {
      const slice = list.slice(i, i + batch);
      const drawn = await Promise.all(
        slice.map(async (pageNumber) => [pageNumber, await drawPage(pdf, pageNumber, width)])
      );
      drawn.forEach(([pageNumber, imageUrl]) => onEach(pageNumber, imageUrl));
    }
  } finally {
    await pdf.destroy();
  }
}