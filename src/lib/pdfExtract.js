import * as pdfjsLib from "pdfjs-dist";

// Bundle pdf.js in the frontend. PDF parsing is client-side only — never done
// in a backend function. The worker is served from the app's public dir (copied
// from pdfjs-dist at build time) so no Vite query suffix is needed.
pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

const MAX_MB = 50;

// Extract a text layer per page from a PDF File. Returns { total, pages }
// where pages is [{ pageNumber, pageText }] in document order. Pages with no
// text layer (scanned images) come back with pageText "" — the review UI flags
// them. onProgress(currentPage, total) is called per page for a progress bar.
export async function extractPdfPages(file, onProgress) {
  if (!file) throw new Error("No PDF file provided.");
  if (file.type && file.type !== "application/pdf" && !/\.pdf$/i.test(file.name || "")) {
    throw new Error("Please choose a PDF file.");
  }
  if (file.size > MAX_MB * 1024 * 1024) {
    throw new Error(`PDF is too large (max ${MAX_MB}MB).`);
  }
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const total = pdf.numPages;
  const pages = [];
  for (let i = 1; i <= total; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let text = (content.items || [])
      .map((it) => (typeof it.str === "string" ? it.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    // Strip a trailing printed folio that matches the page's own number (a
    // common artifact of the text layer). Folio-only pages become empty so
    // the reader shows the illustration alone with nothing to read aloud.
    const tokens = text.split(/\s+/);
    const last = tokens[tokens.length - 1];
    if (last && /^\d+$/.test(last) && Number(last) === i) {
      text = text.slice(0, text.length - last.length).replace(/\s+$/, "");
    }
    pages.push({ pageNumber: i, pageText: text });
    if (onProgress) onProgress(i, total);
  }
  try {
    await pdf.destroy();
  } catch {
    /* ignore */
  }
  return { total, pages };
}

export const PDF_MAX_MB = MAX_MB;