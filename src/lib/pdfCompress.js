import * as pdfjsLib from "pdfjs-dist";
import { jsPDF } from "jspdf";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

export async function fetchPdfBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`The PDF could not be read (${res.status}).`);
  return new Uint8Array(await res.arrayBuffer());
}

// Rebuilds a heavy print-ready PDF as one page image per sheet, so a book whose
// artwork is 3000px can be stored privately and served at a sane size. The page
// size in points is kept, so printing still fills the sheet.
export async function compressPdf(data, { width = 1600, quality = 0.75, onProgress } = {}) {
  const pdf = await pdfjsLib.getDocument({ data, disableAutoFetch: true, disableStream: true }).promise;
  let doc = null;
  try {
    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(3, width / base.width) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      const image = canvas.toDataURL("image/jpeg", quality);
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      const w = Math.round(base.width * 100) / 100;
      const h = Math.round(base.height * 100) / 100;
      const orientation = w > h ? "landscape" : "portrait";
      if (!doc) doc = new jsPDF({ unit: "pt", format: [w, h], orientation, compress: true });
      else doc.addPage([w, h], orientation);
      doc.addImage(image, "JPEG", 0, 0, w, h, undefined, "FAST");
      onProgress?.(n, pdf.numPages);
    }
    return { blob: doc.output("blob"), pages: pdf.numPages };
  } finally {
    await pdf.destroy();
  }
}