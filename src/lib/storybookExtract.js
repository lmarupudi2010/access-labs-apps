import * as pdfjsLib from "pdfjs-dist";
import { base44 } from "@/api/base44Client";

// Client-side storybook extraction. PDF parsing + page rendering happen in the
// browser (no backend timeout), so large PDFs (up to 150 MB) are handled by
// streaming one page at a time. For each page we:
//   - pull the text layer (if any),
//   - render the page to a canvas -> JPEG -> upload to public storage, so the
//     illustration becomes the read-along page image,
//   - flag pages with no text layer for the AI OCR fallback.
//
// OCR is a separate step (ocrPageText) so the caller can show progress and the
// extract function stays a pure transform.

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

const MAX_MB = 150;
const RENDER_SCALE = 1.5;

export async function extractStorybookPages(file, onProgress) {
  if (!file) throw new Error("No PDF file provided.");
  if (file.type && file.type !== "application/pdf" && !/\.pdf$/i.test(file.name || "")) {
    throw new Error("Please choose a PDF file.");
  }
  if (file.size > MAX_MB * 1024 * 1024) {
    throw new Error(`PDF is too large (max ${MAX_MB}MB).`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  const total = pdf.numPages;
  const pages = [];

  for (let i = 1; i <= total; i++) {
    const page = await pdf.getPage(i);

    // Text layer.
    const content = await page.getTextContent();
    let text = (content.items || [])
      .map((it) => (typeof it.str === "string" ? it.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    // Render to JPEG and upload.
    const viewport = page.getViewport({ scale: RENDER_SCALE });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82)
    );
    let illustrationUrl = "";
    if (blob) {
      const imgFile = new File([blob], `page-${i}.jpg`, { type: "image/jpeg" });
      try {
        const up = await base44.integrations.Core.UploadPublicFile({ file: imgFile });
        illustrationUrl = up.file_url || "";
      } catch {}
    }

    pages.push({
      pageNumber: i,
      pageText: text,
      illustrationUrl,
      needsOcr: !text,
    });

    if (onProgress) onProgress(i, total, "Extracting pages");

    // Release canvas memory before the next page.
    canvas.width = 0;
    canvas.height = 0;
  }

  try {
    await pdf.destroy();
  } catch {
    /* ignore */
  }

  return { total, pages };
}

// OCR a page image via the backend (InvokeLLM vision). Returns the story text
// or an empty string. Used for scanned/flattened pages with no text layer.
export async function ocrPageText(imageUrl) {
  if (!imageUrl) return "";
  try {
    const res = await base44.functions.invoke("ocrStorybookPage", { imageUrl });
    const d = res?.data || res;
    return (d?.text || "").toString();
  } catch {
    return "";
  }
}

export const STORYBOOK_PDF_MAX_MB = MAX_MB;