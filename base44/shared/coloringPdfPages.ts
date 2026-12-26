import { pickColoringPagesFromTexts } from "./coloringSample.js";

const MAX_SAMPLE_SOURCE_BYTES = 60 * 1024 * 1024;

// Page numbers for a coloring sample, read from the PDF itself. Used when the
// book has no page records, so a fixed page list cannot land on belongs-to,
// practice, or certificate pages.
export async function coloringPdfPageNumbers(url: string, title: string): Promise<number[]> {
  if (!url) return [];
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > MAX_SAMPLE_SOURCE_BYTES) return [];
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_SAMPLE_SOURCE_BYTES) return [];
    const { getResolvedPDFJS } = await import("npm:unpdf@0.12.1");
    const pdfjs = await getResolvedPDFJS();
    const doc = await pdfjs.getDocument({
      data: bytes,
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
    }).promise;
    const texts: string[] = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const text = (content.items || [])
        .map((item: { str?: string }) => (typeof item.str === "string" ? item.str : ""))
        .join(" ");
      texts.push(text);
      page.cleanup();
    }
    return pickColoringPagesFromTexts(texts, title);
  } catch (error) {
    console.error("coloringPdfPageNumbers failed", { title, error: String(error) });
    return [];
  }
}
