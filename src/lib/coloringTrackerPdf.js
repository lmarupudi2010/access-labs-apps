import { jsPDF } from "jspdf";

// A printable sheet for a child: one card per coloring book finished, with a
// star to color in, the book's name and the day it was finished. One US Letter
// page holds twelve, which is a whole year of coloring for most children.

const PAGE_W = 215.9;
const PAGE_H = 279.4;
const M = 14;
const GAP = 6;
const HEAD = 46;
const FOOT = 12;
const COLS = 3;
const ROWS = 4;
const SLOTS = COLS * ROWS;
const CELL_W = (PAGE_W - M * 2 - GAP * (COLS - 1)) / COLS;
const CELL_H = (PAGE_H - M - HEAD - FOOT - GAP * (ROWS - 1)) / ROWS;

const TEAL = [45, 106, 106];
const AMBER = [176, 138, 62];
const INK = [28, 43, 42];
const MUTED = [92, 107, 106];
const LINE = [205, 210, 206];

// A five-pointed star, drawn as an outline so a child can color it in.
function drawStar(doc, cx, cy, outer, inner) {
  const points = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  const deltas = points.slice(1).map((p, i) => [p[0] - points[i][0], p[1] - points[i][1]]);
  doc.lines(deltas, cx + points[0][0], cy + points[0][1], [1, 1], "S", true);
}

function drawHeader(doc) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(21);
  doc.setTextColor(...TEAL);
  doc.text("My Coloring Tracker", M, 24);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  doc.text("Color in a star every time you finish a coloring book. Write its name and the day you finished.", M, 31);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  doc.text("Name", M, 39);
  doc.text("Started", M + 96, 39);

  doc.setDrawColor(...LINE);
  doc.line(M + 12, 39, M + 88, 39);
  doc.line(M + 109, 39, M + 180, 39);
  doc.line(M, HEAD - 1, PAGE_W - M, HEAD - 1);
}

function drawSlot(doc, x, y, number) {
  doc.setDrawColor(...LINE);
  doc.roundedRect(x, y, CELL_W, CELL_H, 3, 3);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...AMBER);
  doc.text(`${number}`, x + 3.5, y + 6);

  doc.setDrawColor(...AMBER);
  doc.setLineWidth(0.5);
  drawStar(doc, x + CELL_W / 2, y + 15, 9, 3.8);
  doc.setLineWidth(0.2);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text("Book", x + 3.5, y + 30);
  doc.text("Finished on", x + 3.5, y + 40);

  doc.setDrawColor(...LINE);
  doc.line(x + 15, y + 31, x + CELL_W - 3.5, y + 31);
  doc.line(x + 25, y + 41, x + CELL_W - 3.5, y + 41);
}

function drawFooter(doc) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(140, 150, 148);
  doc.text("Access Labs Apps · coloring tracker", M, PAGE_H - 6);
  doc.text("accesslabsapps.com/printing-help", PAGE_W - M, PAGE_H - 6, { align: "right" });
}

export function buildColoringTrackerPdf() {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  drawHeader(doc);
  for (let i = 0; i < SLOTS; i += 1) {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    drawSlot(doc, M + col * (CELL_W + GAP), HEAD + row * (CELL_H + GAP), i + 1);
  }
  drawFooter(doc);
  return doc;
}

// Downloads the tracker as a PDF the family can print as often as they like.
export function downloadColoringTracker() {
  const doc = buildColoringTrackerPdf();
  doc.save("coloring-tracker.pdf");
  return { slots: SLOTS };
}

export default downloadColoringTracker;