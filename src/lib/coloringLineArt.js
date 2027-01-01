import { openPdf } from "@/lib/pdfPageRender";

// One coloring page, drawn in the browser from the book's existing PDF.
// Sitting one does not store a separate line-art file. The file is not
// prefetched past this page, and the picture is painted large enough to stay
// sharp on a phone.
export async function renderColoringLineArt(pdfUrl, pageNumber, width = 1600, maxScale = 3) {
  const pdf = await openPdf(pdfUrl);
  try {
    return await drawLineArt(pdf, pageNumber, width, maxScale);
  } finally {
    await pdf.destroy();
  }
}

// The same, from a PDF that is already open.
export async function drawLineArt(pdf, pageNumber, width = 1600, maxScale = 3) {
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
}
