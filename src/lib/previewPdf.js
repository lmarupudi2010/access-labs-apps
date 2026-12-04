import { jsPDF } from "jspdf";

// The book page's quick preview: the same first three pages the "Look inside"
// panel shows (art and page numbers, never the story text), laid out as a
// landscape sheet a visitor can open and read before deciding to buy.
const PAGE_W = 11; // US Letter, landscape
const PAGE_H = 8.5;
const MARGIN = 0.6;
const HEADER = 0.55;
const FOOTER = 0.5;

// An illustration as a JPEG data URL jsPDF can embed. The pictures are served
// with a permissive CORS header, so the canvas stays readable; a picture that
// cannot be read leaves its page without art rather than failing the preview.
async function toJpeg(url) {
  const img = await new Promise((resolve, reject) => {
    const el = new window.Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("image failed"));
    el.src = url;
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext("2d").drawImage(img, 0, 0);
  return { dataUrl: canvas.toDataURL("image/jpeg", 0.9), width: img.naturalWidth, height: img.naturalHeight };
}

function safeName(title) {
  return String(title || "book")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "book";
}

export async function buildPreviewPdf({ title, spreads }) {
  const pages = (spreads || []).slice(0, 3);
  const doc = new jsPDF({ orientation: "landscape", unit: "in", format: "letter" });

  for (let i = 0; i < pages.length; i += 1) {
    if (i > 0) doc.addPage("letter", "landscape");
    const spread = pages[i];

    // Header: the book's title, so a printed or shared page says what it is.
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(28, 43, 42);
    doc.text(String(title || ""), MARGIN, HEADER - 0.18);

    const boxX = MARGIN;
    const boxY = HEADER;
    const boxW = PAGE_W - MARGIN * 2;
    const boxH = PAGE_H - HEADER - FOOTER;

    let art = null;
    if (spread.illustrationUrl) {
      art = await toJpeg(spread.illustrationUrl).catch(() => null);
    }

    if (art) {
      const scale = Math.min(boxW / art.width, boxH / art.height);
      const w = art.width * scale;
      const h = art.height * scale;
      doc.addImage(art.dataUrl, "JPEG", boxX + (boxW - w) / 2, boxY + (boxH - h) / 2, w, h);
    } else {
      doc.setDrawColor(229, 227, 220);
      doc.rect(boxX, boxY, boxW, boxH);
    }

    // Footer: which page of the sample this is, and that it is a preview.
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(92, 107, 106);
    doc.text(
      spread.pageNumber > 0
        ? `Page ${spread.pageNumber} of ${pages.length}`
        : String(spread.label || "Cover"),
      MARGIN,
      PAGE_H - 0.28
    );
    doc.text("Sample preview", PAGE_W - MARGIN, PAGE_H - 0.28, { align: "right" });
  }

  return doc;
}

// Opens the preview in a new tab, which the browser's own PDF viewer shows.
// The blank tab is opened inside the click so the browser does not treat it as
// a pop-up; if it is blocked, the PDF is saved instead.
export async function openPreviewPdf({ title, spreads }) {
  const pages = (spreads || []).slice(0, 3);
  if (!pages.length) throw new Error("no pages to preview");

  const win = window.open("", "_blank");
  try {
    const doc = await buildPreviewPdf({ title, spreads: pages });
    const url = doc.output("bloburl");
    if (win && !win.closed) {
      win.location.replace(url);
      return;
    }
    doc.save(`${safeName(title)}-preview.pdf`);
  } catch (error) {
    if (win && !win.closed) win.close();
    throw error;
  }
}