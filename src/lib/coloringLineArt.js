import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// One coloring page, drawn in the browser from the book's existing PDF.
// Sitting one does not store a separate line-art file.
export async function renderColoringLineArt(pdfUrl, pageNumber, width = 1000, maxScale = 2) {
  const pdf = await pdfjsLib.getDocument({ url: pdfUrl }).promise;
  try {
    const safe = Math.min(Math.max(1, pageNumber), pdf.numPages);
    const page = await pdf.getPage(safe);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(maxScale, width / base.width) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    const url = canvas.toDataURL("image/png");
    canvas.width = 0;
    canvas.height = 0;
    page.cleanup();
    return { url, pageNumber: safe, pageCount: pdf.numPages };
  } finally {
    await pdf.destroy();
  }
}