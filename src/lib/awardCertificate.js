import { jsPDF } from "jspdf";
import { circularPhotoDataUrl, coverMarkDataUrl } from "@/lib/awardPhoto";

// The award as a US Letter page, drawn with jsPDF at 72 dpi (points) so the type
// is vector and the photo prints at its own resolution. Everything happens in
// the browser: the photo never leaves the device.
const TEAL = [45, 106, 106];
const INK = [28, 43, 42];
const MUTED = [92, 107, 106];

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

export async function downloadAwardPdf({ name, photoUrl, bookTitle, coverUrl, giver, dateText }) {
  const doc = new jsPDF({ unit: "pt", format: "letter", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const mid = pageW / 2;

  doc.setDrawColor(...TEAL);
  doc.setLineWidth(2);
  doc.roundedRect(36, 36, pageW - 72, 720, 8, 8);
  doc.setLineWidth(0.75);
  doc.roundedRect(44, 44, pageW - 88, 704, 6, 6);

  const cover = await coverMarkDataUrl(coverUrl, 200);
  if (cover) doc.addImage(cover, "JPEG", mid - 27, 76, 54, 72);

  doc.setTextColor(...MUTED);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text("THIS AWARD IS PROUDLY GIVEN TO", mid, 196, { align: "center", charSpace: 2 });

  doc.setTextColor(...INK);
  doc.setFont("times", "bolditalic");
  const childName = String(name || "").trim();
  fitSize(doc, childName, 440, 42, 20);
  doc.text(childName, mid, 240, { align: "center" });

  const photo = await circularPhotoDataUrl(photoUrl, 1000);
  const radius = 96;
  const centerY = 372;
  if (photo) doc.addImage(photo, "PNG", mid - radius, centerY - radius, radius * 2, radius * 2);
  doc.setDrawColor(...TEAL);
  doc.setLineWidth(3);
  doc.circle(mid, centerY, radius, "S");

  doc.setTextColor(...MUTED);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text("FOR COMPLETING", mid, 508, { align: "center", charSpace: 2 });

  doc.setTextColor(...INK);
  doc.setFont("times", "bold");
  doc.setFontSize(21);
  const titleLines = doc.splitTextToSize(String(bookTitle || ""), 440);
  doc.text(titleLines.slice(0, 2), mid, 540, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  let y = 598;
  if (String(giver || "").trim()) {
    doc.text(String(giver).trim(), mid, y, { align: "center" });
    y += 22;
  }
  if (dateText) doc.text(dateText, mid, y, { align: "center" });

  doc.setTextColor(...MUTED);
  doc.setFontSize(9);
  doc.text("Access Labs Apps", mid, 726, { align: "center" });

  doc.save(fileNameFor(name));
}