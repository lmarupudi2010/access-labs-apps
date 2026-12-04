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

// The first three pages to sample: the first page after the front matter, then
// the two that follow it.
export async function renderPdfSamples(url, { count = 3, width = 900 } = {}) {
  const pdf = await pdfjsLib.getDocument({ url }).promise;
  try {
    const start = await detectStartPage(pdf);
    const numbers = [];
    for (let n = start; n <= pdf.numPages && numbers.length < count; n++) numbers.push(n);
    const pages = [];
    for (const pageNumber of numbers) {
      pages.push({ pageNumber, illustrationUrl: await drawPage(pdf, pageNumber, width) });
    }
    return pages;
  } finally {
    await pdf.destroy();
  }
}

// Thumbnails for every page of a printable PDF, drawn one after another so the
// chooser fills in progressively instead of freezing while a whole book renders.
export async function renderPdfThumbnails(url, pageNumbers, onEach, { width = 300 } = {}) {
  const pdf = await pdfjsLib.getDocument({ url }).promise;
  try {
    for (const pageNumber of pageNumbers) {
      if (pageNumber > pdf.numPages) continue;
      onEach(pageNumber, await drawPage(pdf, pageNumber, width));
    }
  } finally {
    await pdf.destroy();
  }
}