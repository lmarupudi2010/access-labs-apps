import { jsPDF } from "jspdf";

// A compact work sheet for the covers still to be replaced: one dense cell per
// book with its current cover as the reference, its number, title, the name the
// artwork prints and the name it should carry, plus a box to tick once done.
// Two columns × five rows per A4 page, so 52 books fit on six pages.

const PAGE_W = 210;
const PAGE_H = 297;
const M = 12; // page margin
const GAP = 6;
const HEAD = 24;
const FOOT = 10;
const COLS = 2;
const ROWS = 5;
const CELL_W = (PAGE_W - M * 2 - GAP) / COLS;
const CELL_H = (PAGE_H - M - HEAD - FOOT) / ROWS;
const THUMB_W = 26;
const THUMB_H = 36;

// Downscale each cover in the browser so the PDF stays a few hundred KB.
async function thumbnail(url) {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const bitmap = await createImageBitmap(await res.blob());
    const width = Math.min(260, bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.round((bitmap.height * width) / bitmap.width);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.72), w: canvas.width, h: canvas.height };
  } catch {
    return null;
  }
}

function drawHeader(doc, count) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(28, 43, 42);
  doc.text("Covers to replace", M, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(92, 107, 106);
  const today = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  doc.text(`${count} ${count === 1 ? "book" : "books"} · checklist prepared ${today}`, M, 21);
  doc.setDrawColor(229, 227, 220);
  doc.line(M, HEAD - 1, PAGE_W - M, HEAD - 1);
}

function drawFooter(doc, page, pages) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(140, 150, 148);
  doc.text("Access Labs Apps · covers to replace", M, PAGE_H - 5);
  doc.text(`page ${page} of ${pages}`, PAGE_W - M, PAGE_H - 5, { align: "right" });
}

function drawCell(doc, cell, x, y) {
  const top = y + 2;

  if (cell.image) {
    const ratio = cell.image.w / cell.image.h;
    let w = THUMB_W;
    let h = w / ratio;
    if (h > THUMB_H) {
      h = THUMB_H;
      w = h * ratio;
    }
    doc.addImage(cell.image.dataUrl, "JPEG", x, top, w, h);
    doc.setDrawColor(214, 210, 200);
    doc.rect(x, top, w, h);
  } else {
    doc.setDrawColor(214, 210, 200);
    doc.rect(x, top, THUMB_W, THUMB_H);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6);
    doc.setTextColor(160, 165, 163);
    doc.text("no image", x + THUMB_W / 2, top + THUMB_H / 2, { align: "center" });
  }

  const tx = x + THUMB_W + 4;
  const tw = CELL_W - THUMB_W - 5;
  let ty = top + 4;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(176, 138, 62);
  doc.text(`No. ${cell.number}`, tx, ty);

  ty += 5;
  doc.setFontSize(9);
  doc.setTextColor(28, 43, 42);
  const title = doc.splitTextToSize(cell.title, tw).slice(0, 3);
  doc.text(title, tx, ty);
  ty += title.length * 4 + 2.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(122, 128, 126);
  const printed = doc.splitTextToSize(cell.printed, tw).slice(0, 2);
  doc.text(printed, tx, ty);
  ty += printed.length * 3.2 + 2.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(45, 106, 106);
  const should = doc.splitTextToSize(cell.should, tw).slice(0, 2);
  doc.text(should, tx, ty);

  // Tick box for the person doing the work, in the bottom corner of the cell so
  // it never lands on the name lines.
  const boxSize = 3.2;
  const boxX = x + CELL_W - 4 - boxSize;
  const boxY = top + CELL_H - 8;
  doc.setDrawColor(150, 158, 155);
  doc.rect(boxX, boxY, boxSize, boxSize);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.2);
  doc.setTextColor(140, 148, 145);
  doc.text("replaced", boxX - 1.6, boxY + 2.6, { align: "right" });
}

export async function buildCoverChecklistPdf(rows) {
  const cells = await Promise.all(
    rows.map(async (row, index) => ({
      number: String(index + 1).padStart(2, "0"),
      title: row.title || "Untitled",
      printed: row.printedName
        ? `Prints: ${row.printedName}`
        : "Prints: no author name",
      should: row.recordAuthor ? `Should read: ${row.recordAuthor}` : "Should read: (no author on record)",
      image: await thumbnail(row.coverImageUrl),
    }))
  );

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const perPage = COLS * ROWS;
  const pages = Math.max(1, Math.ceil(cells.length / perPage));

  for (let page = 0; page < pages; page += 1) {
    if (page > 0) doc.addPage();
    drawHeader(doc, cells.length);
    cells.slice(page * perPage, (page + 1) * perPage).forEach((cell, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      drawCell(doc, cell, M + col * (CELL_W + GAP), HEAD + row * CELL_H);
    });
    drawFooter(doc, page + 1, pages);
  }

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`covers-to-replace-${stamp}.pdf`);
  return { count: cells.length, pages };
}

export default buildCoverChecklistPdf;