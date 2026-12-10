import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// Range requests only. Streaming would keep fetching the rest of the file
// after the pages on screen are drawn, which is the whole book on a phone.
export const PDF_LOAD_OPTIONS = {
  disableAutoFetch: true,
  disableStream: true,
};

export function openPdf(url) {
  return pdfjsLib.getDocument({ url, ...PDF_LOAD_OPTIONS }).promise;
}

// One page as a JPEG the page can show large. The blob is revoked by the view
// that asked for it, when that batch is replaced.
export async function renderPageJpeg(pdf, pageNumber, width) {
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(3, width / base.width) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((value) => {
      if (value) resolve(value);
      else reject(new Error("page"));
    }, "image/jpeg", 0.92);
  });
  canvas.width = 0;
  canvas.height = 0;
  page.cleanup();
  return URL.createObjectURL(blob);
}
