import { jsPDF } from "jspdf";
import {
  circularPhotoDataUrl,
  coverMarkDataUrl,
  sheetArtworkDataUrl,
} from "@/lib/awardPhoto";
import { awardTemplate } from "@/lib/awardTemplates";

// The award as a US Letter page, drawn with jsPDF at 72 dpi (points) so the type
// is vector and the photo prints at its own resolution. Everything happens in
// the browser: the photo and any uploaded artwork never leave the device.
//
// Four designs share one layout so the words always sit in the same order; each
// design brings its own frame, palette, heading treatment and photo shape.
const LAYOUT = {
  heading: 96,
  coverTop: 118,
  coverW: 46,
  coverH: 61,
  kicker: 210,
  name: 250,
  photoTop: 288,
  photoSize: 184,
  forLine: 516,
  title: 548,
  meta: 604,
  foot: 724,
};

const STYLES = {
  star: {
    accent: [45, 106, 106],
    soft: [176, 138, 62],
    ink: [28, 43, 42],
    muted: [92, 107, 106],
    nameFont: ["times", "bolditalic"],
    nameSize: 42,
    nameMax: 440,
    nameSpace: 0,
    nameCase: "sentence",
  },
  artist: {
    accent: [193, 82, 63],
    soft: [138, 90, 143],
    ink: [58, 42, 44],
    muted: [122, 92, 88],
    nameFont: ["times", "italic"],
    nameSize: 46,
    nameMax: 440,
    nameSpace: 0,
    nameCase: "sentence",
  },
  safety: {
    accent: [31, 79, 107],
    soft: [47, 122, 95],
    ink: [18, 38, 47],
    muted: [79, 102, 114],
    nameFont: ["helvetica", "bold"],
    nameSize: 34,
    nameMax: 400,
    nameSpace: 1.2,
    nameCase: "upper",
  },
  custom: {
    accent: [111, 91, 69],
    soft: [176, 138, 62],
    ink: [36, 31, 26],
    muted: [107, 96, 85],
    nameFont: ["times", "bolditalic"],
    nameSize: 42,
    nameMax: 440,
    nameSpace: 0,
    nameCase: "sentence",
  },
};

export function todayValue() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatAwardDate(value) {
  if (!value) return "";
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
}

function fitSize(doc, text, maxWidth, start, min) {
  let size = start;
  doc.setFontSize(size);
  while (size > min && doc.getTextWidth(text) > maxWidth) {
    size -= 1;
    doc.setFontSize(size);
  }
  return size;
}

function fileNameFor(name) {
  const slug = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug ? `award-${slug}.pdf` : "award.pdf";
}

// A filled five-point star, for the Star Reader band. jsPDF has no star shape of
// its own, so it is drawn from ten points.
function star(doc, cx, cy, radius, color) {
  const points = [];
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  const deltas = points
    .slice(1)
    .map(([x, y], i) => [x - points[i][0], y - points[i][1]]);
  doc.setFillColor(...color);
  doc.lines(deltas, points[0][0], points[0][1], [1, 1], "F", true);
}

// A small, quiet brand mark in the bottom-right corner of the finished award, so
// a saved or emailed certificate always carries who made it. Drawn in the
// design's own muted ink at half strength, under the certificate's own words.
function drawCornerMark(doc, pageW, s) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...s.muted);
  doc.setGState(new doc.GState({ opacity: 0.5 }));
  doc.text("Access Labs", pageW - 50, 736, { align: "right", charSpace: 0.8 });
  doc.setGState(new doc.GState({ opacity: 1 }));
}

// ── The four frames ───────────────────────────────────────────────────────────
function drawStar(doc, { pageW, mid, heading, cover, photo }) {
  const s = STYLES.star;
  doc.setDrawColor(...s.accent);
  doc.setLineWidth(2);
  doc.roundedRect(36, 36, pageW - 72, 720, 8, 8);
  doc.setDrawColor(...s.soft);
  doc.setLineWidth(0.9);
  doc.roundedRect(45, 45, pageW - 90, 702, 6, 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  const label = heading.toUpperCase();
  const bandW = doc.getTextWidth(label) + 70;
  doc.setFillColor(...s.accent);
  doc.roundedRect(mid - bandW / 2, 78, bandW, 26, 13, 13, "F");
  doc.setTextColor(255, 255, 255);
  doc.text(label, mid, 95, { align: "center", charSpace: 1.8 });
  star(doc, mid - bandW / 2 - 18, 91, 6, s.soft);
  star(doc, mid + bandW / 2 + 18, 91, 6, s.soft);

  if (cover) doc.addImage(cover, "JPEG", mid - LAYOUT.coverW / 2, 116, LAYOUT.coverW, LAYOUT.coverH);
  if (photo) doc.addImage(photo, "PNG", mid - 92, LAYOUT.photoTop, 184, 184);
  doc.setDrawColor(...s.accent);
  doc.setLineWidth(3);
  doc.circle(mid, LAYOUT.photoTop + 92, 92, "S");
}

function drawArtist(doc, { pageW, mid, heading, cover, photo }) {
  const s = STYLES.artist;
  doc.setDrawColor(...s.accent);
  doc.setLineWidth(2);
  doc.roundedRect(36, 36, pageW - 72, 720, 44, 44);
  doc.setDrawColor(...s.soft);
  doc.setLineWidth(0.7);
  doc.roundedRect(44, 44, pageW - 88, 704, 38, 38);

  doc.setFont("times", "bolditalic");
  doc.setFontSize(21);
  doc.setTextColor(...s.accent);
  doc.text(heading, mid, LAYOUT.heading, { align: "center" });
  doc.setDrawColor(...s.accent);
  doc.setLineWidth(1);
  doc.line(mid - 96, 108, mid + 96, 108);

  if (cover)
    doc.addImage(cover, "JPEG", mid - LAYOUT.coverW / 2, LAYOUT.coverTop, LAYOUT.coverW, LAYOUT.coverH);
  if (photo) doc.addImage(photo, "PNG", mid - 88, 292, 176, 176);
  doc.setDrawColor(...s.accent);
  doc.setLineWidth(3);
  doc.roundedRect(mid - 88, 292, 176, 176, 18, 18, "S");
  doc.setDrawColor(...s.soft);
  doc.setLineWidth(0.8);
  doc.roundedRect(mid - 94, 286, 188, 188, 21, 21, "S");

  const dots = [s.accent, s.soft, [224, 165, 95], s.accent, s.soft];
  dots.forEach((color, i) => {
    doc.setFillColor(...color);
    doc.circle(mid - 56 + i * 28, 700, 5, "F");
  });
}

function drawSafety(doc, { pageW, mid, heading, cover, photo }) {
  const s = STYLES.safety;
  doc.setDrawColor(...s.accent);
  doc.setLineWidth(4);
  doc.rect(36, 36, pageW - 72, 720);
  doc.setDrawColor(...s.soft);
  doc.setLineWidth(1.2);
  doc.rect(47, 47, pageW - 94, 698);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  const label = heading.toUpperCase();
  const bandW = doc.getTextWidth(label) + 74;
  doc.setFillColor(...s.accent);
  doc.rect(mid - bandW / 2, 76, bandW, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.text(label, mid, 94.5, { align: "center", charSpace: 2 });

  if (cover)
    doc.addImage(cover, "JPEG", mid - LAYOUT.coverW / 2, 120, LAYOUT.coverW, LAYOUT.coverH);
  if (photo) doc.addImage(photo, "PNG", mid - 86, 294, 172, 172);
  doc.setDrawColor(...s.accent);
  doc.setLineWidth(3);
  doc.roundedRect(mid - 86, 294, 172, 172, 8, 8, "S");
  doc.setDrawColor(...s.soft);
  doc.setLineWidth(1);
  doc.roundedRect(mid - 92, 288, 184, 184, 10, 10, "S");
}

async function drawCustom(doc, { pageW, mid, heading, cover, photo, art }) {
  const s = STYLES.custom;
  const artwork = await sheetArtworkDataUrl(art, 1275, 1650);
  if (artwork) doc.addImage(artwork, "JPEG", 0, 0, pageW, 792);

  // A light panel over the artwork, so the words always sit on paper.
  doc.setGState(new doc.GState({ opacity: artwork ? 0.93 : 1 }));
  doc.setFillColor(255, 255, 255);
  doc.rect(36, 36, pageW - 72, 720, "F");
  doc.setGState(new doc.GState({ opacity: 1 }));

  doc.setDrawColor(...s.accent);
  doc.setLineWidth(1.5);
  doc.rect(36, 36, pageW - 72, 720);
  doc.setDrawColor(...s.soft);
  doc.setLineWidth(0.8);
  doc.line(mid - 120, 106, mid + 120, 106);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(...s.muted);
  doc.text(heading.toUpperCase(), mid, LAYOUT.heading, { align: "center", charSpace: 2 });

  if (cover)
    doc.addImage(cover, "JPEG", mid - LAYOUT.coverW / 2, LAYOUT.coverTop, LAYOUT.coverW, LAYOUT.coverH);
  if (photo) doc.addImage(photo, "PNG", mid - 92, LAYOUT.photoTop, 184, 184);
  doc.setDrawColor(...s.accent);
  doc.setLineWidth(2.5);
  doc.circle(mid, LAYOUT.photoTop + 92, 92, "S");
}

const FRAMES = {
  star: drawStar,
  artist: drawArtist,
  safety: drawSafety,
  custom: drawCustom,
};

// The words themselves: identical in every design, so the award says the same
// thing whichever frame is chosen.
function drawWords(doc, { mid, name, bookTitle, giver, dateText, s }) {
  doc.setTextColor(...s.muted);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text("THIS AWARD IS PROUDLY GIVEN TO", mid, LAYOUT.kicker, {
    align: "center",
    charSpace: 2,
  });

  doc.setTextColor(...s.ink);
  doc.setFont(...s.nameFont);
  const raw = String(name || "").trim();
  const childName = s.nameCase === "upper" ? raw.toUpperCase() : raw;
  fitSize(doc, childName, s.nameMax, s.nameSize, 18);
  doc.text(childName, mid, LAYOUT.name, { align: "center", charSpace: s.nameSpace });

  doc.setTextColor(...s.muted);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text("FOR COMPLETING", mid, LAYOUT.forLine, { align: "center", charSpace: 2 });

  doc.setTextColor(...s.ink);
  doc.setFont("times", "bold");
  doc.setFontSize(21);
  const titleLines = doc.splitTextToSize(String(bookTitle || ""), 440);
  doc.text(titleLines.slice(0, 2), mid, LAYOUT.title, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  let y = LAYOUT.meta;
  if (String(giver || "").trim()) {
    doc.text(String(giver).trim(), mid, y, { align: "center" });
    y += 22;
  }
  if (dateText) doc.text(dateText, mid, y, { align: "center" });

  doc.setTextColor(...s.muted);
  doc.setFontSize(9);
  doc.text("Access Labs Apps", mid, LAYOUT.foot, { align: "center" });
}

// Builds the finished award and hands the file back, so the page can offer a
// download button once it exists.
export async function buildAwardPdf({
  template,
  name,
  photoUrl,
  artUrl,
  bookTitle,
  coverUrl,
  giver,
  dateText,
}) {
  const design = awardTemplate(template);
  const style = STYLES[design.id];
  const doc = new jsPDF({ unit: "pt", format: "letter", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const mid = pageW / 2;

  const [cover, photo] = await Promise.all([
    coverMarkDataUrl(coverUrl, 200),
    circularPhotoDataUrl(photoUrl, 1000),
  ]);

  await FRAMES[design.id](doc, {
    pageW,
    mid,
    heading: design.heading,
    cover,
    photo,
    art: artUrl,
  });
  drawWords(doc, { mid, name, bookTitle, giver, dateText, s: style });
  drawCornerMark(doc, pageW, style);

  return { blob: doc.output("blob"), fileName: fileNameFor(name) };
}