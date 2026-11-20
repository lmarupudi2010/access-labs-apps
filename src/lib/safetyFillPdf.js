// Browser-only sheet builder for the Family Safety Printables fill-in tools.
//
// Every download is one watermarked, three-page PDF built here on the device:
//   page 1  the sheet itself, with the visitor's details on it
//   page 2  the same details as cut-out cards (crop marks included)
//   page 3  how to use the sheet, plus the print tips
// Nothing is uploaded and nothing is fetched: there is no server round trip
// anywhere in this file, and the values never leave the browser tab.
//
// Design rules: 12 mm margins, body text at least 14 pt, page headings at least
// 24 pt, an icon beside every instruction, 85 x 54 mm cards with crop marks,
// ink-saver versions drawn in outlines only, a light diagonal watermark and a
// footer on every page.
import { jsPDF } from "jspdf";
import { PRINT_TIPS } from "@/lib/safetyPrintables";

const PT_PER_MM = 2.83465;
const MARGIN = 12 * PT_PER_MM;
const BODY = 14;
const HEADING = 26;
const CARD_TITLE = 16;
const FOOTER_SIZE = 12;
const LABEL_W = 168;
const CARD_W = 85 * PT_PER_MM;
const CARD_H = 54 * PT_PER_MM;
const CARD_GAP = 14 * PT_PER_MM;
const FOOTER_SITE = "accesslabsapps.com";
const WATERMARK = "accesslabsapps.com  ·  Access Labs Apps";

const TEAL = [45, 106, 106];
const CORAL = [168, 69, 52];
const AMBER = [233, 162, 59];
const INK = [28, 43, 42];
const MUTED = [110, 120, 120];
const RULE = [205, 205, 205];
const WATERMARK_INK = [227, 232, 231];
const WATERMARK_MONO = [232, 232, 232];

const tint = (rgb, mono) => (mono ? [0, 0, 0] : rgb);

// Simple, child-friendly vector icons (no icon font, so they print identically
// everywhere). In ink-saver mode they are outlines only.
function drawIcon(doc, kind, x, y, size, rgb, mono) {
  const c = tint(rgb, mono);
  const half = size / 2;
  doc.setDrawColor(c[0], c[1], c[2]);
  doc.setLineWidth(1.1);
  doc.setFillColor(mono ? 255 : c[0], mono ? 255 : c[1], mono ? 255 : c[2]);
  const fill = mono ? "S" : "F";
  doc.roundedRect(x, y, size, size, half * 0.6, half * 0.6, fill);

  const glyph = mono ? [0, 0, 0] : [255, 255, 255];
  doc.setDrawColor(glyph[0], glyph[1], glyph[2]);
  doc.setFillColor(glyph[0], glyph[1], glyph[2]);
  const g = size * 0.52;
  const cx = x + half;
  const cy = y + half;

  if (kind === "phone") {
    doc.circle(cx - g * 0.26, cy - g * 0.24, g * 0.16, "F");
    doc.circle(cx + g * 0.26, cy + g * 0.24, g * 0.16, "F");
    doc.setLineWidth(1.6);
    doc.line(cx - g * 0.2, cy - g * 0.18, cx + g * 0.2, cy + g * 0.18);
  } else if (kind === "home") {
    doc.triangle(cx, cy - g * 0.42, cx - g * 0.44, cy + g * 0.02, cx + g * 0.44, cy + g * 0.02, "F");
    doc.rect(cx - g * 0.26, cy + g * 0.04, g * 0.52, g * 0.34, "F");
  } else if (kind === "heart") {
    doc.circle(cx - g * 0.2, cy - g * 0.16, g * 0.22, "F");
    doc.circle(cx + g * 0.2, cy - g * 0.16, g * 0.22, "F");
    doc.triangle(cx - g * 0.42, cy - g * 0.04, cx + g * 0.42, cy - g * 0.04, cx, cy + g * 0.42, "F");
  } else if (kind === "cross") {
    doc.rect(cx - g * 0.12, cy - g * 0.4, g * 0.24, g * 0.8, "F");
    doc.rect(cx - g * 0.4, cy - g * 0.12, g * 0.8, g * 0.24, "F");
  } else if (kind === "shield") {
    doc.triangle(cx - g * 0.4, cy - g * 0.36, cx + g * 0.4, cy - g * 0.36, cx, cy + g * 0.44, "F");
    doc.rect(cx - g * 0.4, cy - g * 0.36, g * 0.8, g * 0.3, "F");
  } else if (kind === "pin") {
    doc.circle(cx, cy - g * 0.1, g * 0.28, "F");
    doc.triangle(cx - g * 0.24, cy + g * 0.08, cx + g * 0.24, cy + g * 0.08, cx, cy + g * 0.44, "F");
  } else {
    doc.setLineWidth(1.8);
    doc.line(cx - g * 0.34, cy + g * 0.02, cx - g * 0.06, cy + g * 0.3);
    doc.line(cx - g * 0.06, cy + g * 0.3, cx + g * 0.36, cy - g * 0.3);
  }
}

const GUIDE_STEPS = [
  'Print at 100% scale, not "fit to page", so the cards come out the size they were drawn.',
  "Fill in page 1 by hand, or type the details in on accesslabsapps.com and print the finished sheet.",
  "Cut out the cards on page 2 along the crop marks. Keep one in a wallet, one in a school bag and one on the fridge.",
  "Read the numbers together every few months, and whenever someone changes their phone.",
];

export function buildSafetyPdf({ form, values = {}, country, paper = "a4", mode = "colour" }) {
  const mono = mode === "bw";
  const doc = new jsPDF({ unit: "pt", format: paper === "letter" ? "letter" : "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const right = pageW - MARGIN;
  const bottom = pageH - MARGIN - 22;
  const textInk = mono ? [0, 0, 0] : INK;
  const mutedInk = tint(MUTED, mono);

  const font = (size, style, rgb) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
  };

  const write = (text, x, y, size, style, rgb, align) => {
    font(size, style, rgb);
    if (align) doc.text(text, x, y, { align });
    else doc.text(text, x, y);
  };

  // One line of text, shortened with "..." instead of spilling past its column.
  const clip = (text, width, size, style) => {
    font(size, style, textInk);
    const source = String(text || "").trim();
    if (!source || doc.getTextWidth(source) <= width) return source;
    let cut = source;
    while (cut.length > 1 && doc.getTextWidth(`${cut}...`) > width) cut = cut.slice(0, -1);
    return `${cut}...`;
  };

  const wrap = (text, width, size = BODY, style = "normal") => {
    font(size, style, textInk);
    return doc.splitTextToSize(String(text || ""), width);
  };

  // A light diagonal mark behind everything on the page, so a shared copy still
  // says where it came from.
  const watermark = () => {
    font(30, "bold", mono ? WATERMARK_MONO : WATERMARK_INK);
    doc.text(WATERMARK, pageW / 2, pageH / 2, { align: "center", angle: 34 });
  };

  const heading = (text, y, size = HEADING, rgb = TEAL) => {
    const lines = wrap(text, right - MARGIN, size, "bold");
    write(lines, MARGIN, y, size, "bold", tint(rgb, mono));
    return y + lines.length * size * 1.18;
  };

  const instruction = (text, y, kind, size = BODY) => {
    const lines = wrap(text, right - MARGIN - 26, size);
    drawIcon(doc, kind, MARGIN, y - size * 0.95, 17, AMBER, mono);
    write(lines, MARGIN + 26, y, size, "normal", textInk);
    return y + Math.max(1, lines.length) * size * 1.32 + 4;
  };

  const emergencyBlock = (y) => {
    const numbers = (country?.numbers || []).filter((n) => (values[n.key] || n.value || "").trim());
    if (!numbers.length) return y;
    const boxH = 26 + numbers.length * (BODY * 1.5);
    doc.setDrawColor(...tint(TEAL, mono));
    doc.setFillColor(mono ? 255 : 245, mono ? 255 : 250, mono ? 255 : 244);
    doc.setLineWidth(1.2);
    doc.roundedRect(MARGIN, y - BODY * 1.15, right - MARGIN, boxH, 8, 8, mono ? "S" : "FD");
    let cursor = y;
    write("In an emergency, call", MARGIN + 14, cursor, BODY, "bold", tint(CORAL, mono));
    cursor += BODY * 1.4;
    for (const number of numbers) {
      drawIcon(doc, "phone", MARGIN + 12, cursor - BODY * 0.95, 17, CORAL, mono);
      write(clip(number.label, right - MARGIN - 120, BODY, "normal"), MARGIN + 40, cursor, BODY, "normal", textInk);
      const value = (values[number.key] || number.value || "").trim();
      write(clip(value, 96, BODY + 4, "bold"), right - 16, cursor, BODY + 4, "bold", tint(CORAL, mono), "right");
      cursor += BODY * 1.5;
    }
    return y + boxH + 12;
  };

  // ── Page 1: the sheet, sized so every field stays on this one page ─────────
  const buildSheetPage = () => {
    watermark();
    let y = MARGIN + HEADING;
    y = heading(form.title, y);
    y = instruction(form.blurb, y + 6, form.sections?.[0]?.icon || "check");
    if (form.countryNumbers) y = emergencyBlock(y + 8);

    const sections = (form.sections || []).filter((section) => (section.fields || []).length);
    const headCount = sections.length;
    const rowCount = sections.reduce((total, section) => total + section.fields.length, 0);
    const space = bottom - y - 16;
    const stepFor = (withHeads) =>
      Math.min(24, (space - (withHeads ? headCount * 30 : 0)) / Math.max(1, rowCount));
    let showHeads = true;
    let step = stepFor(true);
    if (step < 16) {
      showHeads = false;
      step = Math.max(14, stepFor(false));
    }

    const drawRow = (label, value, atY) => {
      write(clip(label, LABEL_W - 10, BODY, "bold"), MARGIN, atY, BODY, "bold", textInk);
      const shown = clip(value, right - MARGIN - LABEL_W, BODY, "normal");
      if (shown) write(shown, MARGIN + LABEL_W, atY, BODY, "normal", textInk);
      doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
      doc.setLineWidth(0.7);
      doc.line(MARGIN, atY + 4, right, atY + 4);
    };

    let cursor = y + 6;
    for (const section of sections) {
      if (showHeads) {
        cursor += BODY + 8;
        write(clip(section.title, right - MARGIN, 18, "bold"), MARGIN, cursor, 18, "bold", tint(TEAL, mono));
        cursor += 6;
      }
      for (const field of section.fields) {
        cursor += step;
        drawRow(field.label, values[field.key], cursor);
      }
    }
  };

  // ── Page 2: the same details as cut-out cards ──────────────────────────────
  const cropMarks = (x, y) => {
    const arm = 8;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.6);
    const corners = [
      [x, y, -arm, 0],
      [x, y, 0, -arm],
      [x + CARD_W, y, arm, 0],
      [x + CARD_W, y, 0, -arm],
      [x, y + CARD_H, -arm, 0],
      [x, y + CARD_H, 0, arm],
      [x + CARD_W, y + CARD_H, arm, 0],
      [x + CARD_W, y + CARD_H, 0, arm],
    ];
    for (const [cx, cy, dx, dy] of corners) doc.line(cx, cy, cx + dx, cy + dy);
  };

  const cardFields = () => {
    const all = (form.sections || []).flatMap((section) => section.fields || []);
    if (form.cardFields?.length) {
      return form.cardFields.map((key) => all.find((field) => field.key === key)).filter(Boolean);
    }
    return all.slice(0, 6);
  };

  const drawCard = (x, y, fields) => {
    if (mono) {
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(1.1);
      doc.roundedRect(x, y, CARD_W, CARD_H, 10, 10, "S");
    } else {
      // White paper inside the card keeps the watermark off the writing area.
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...tint(TEAL, mono));
      doc.setLineWidth(1.1);
      doc.roundedRect(x, y, CARD_W, CARD_H, 10, 10, "FD");
    }
    cropMarks(x, y);

    drawIcon(doc, "heart", x + 12, y + 10, 18, CORAL, mono);
    write(
      clip(form.cardTitle || form.title, CARD_W - 60, CARD_TITLE, "bold"),
      x + 38,
      y + 24,
      CARD_TITLE,
      "bold",
      tint(TEAL, mono)
    );

    const labelW = CARD_W * 0.42;
    const start = y + 42;
    const limit = y + CARD_H - 12;
    const step = Math.max(12, Math.min(22, (limit - start) / Math.max(1, fields.length)));
    let cursor = start;
    for (const field of fields) {
      write(clip(field.label, labelW, 10, "normal"), x + 12, cursor, 10, "normal", mutedInk);
      const value = String(values[field.key] || "").trim();
      if (value) {
        write(clip(value, CARD_W - 24 - labelW - 8, 11, "bold"), x + 12 + labelW, cursor, 11, "bold", textInk);
      }
      doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
      doc.setLineWidth(0.6);
      doc.line(x + 12, cursor + 4, x + CARD_W - 12, cursor + 4);
      cursor += step;
    }
  };

  const buildCardsPage = () => {
    doc.addPage();
    watermark();
    let y = MARGIN + HEADING;
    y = heading("Cut-out cards", y, 22);
    y = instruction(
      "Print on thicker paper if you can, cut along the crop marks, and keep one copy in a wallet, one in a school bag and one on the fridge.",
      y + 4,
      "heart"
    );

    const fields = cardFields();
    const columns = 2;
    const rows = 2;
    const gridW = columns * CARD_W + (columns - 1) * CARD_GAP;
    const startX = MARGIN + Math.max(0, (right - MARGIN - gridW) / 2);
    const startY = Math.max(y + 20, MARGIN + 150);
    for (let index = 0; index < columns * rows; index += 1) {
      const column = index % columns;
      const rowIndex = Math.floor(index / columns);
      drawCard(
        startX + column * (CARD_W + CARD_GAP),
        startY + rowIndex * (CARD_H + CARD_GAP),
        fields
      );
    }
  };

  // ── Page 3: how to use the sheet ──────────────────────────────────────────
  const buildGuidePage = () => {
    doc.addPage();
    watermark();
    let y = MARGIN + HEADING;
    y = heading("How to use this sheet", y, 24);

    GUIDE_STEPS.forEach((step, index) => {
      doc.setFillColor(...tint(TEAL, mono));
      doc.setDrawColor(...tint(TEAL, mono));
      doc.setLineWidth(1);
      doc.circle(MARGIN + 9, y - 5, 9, mono ? "S" : "F");
      write(String(index + 1), MARGIN + 9, y - 1, 11, "bold", mono ? [0, 0, 0] : [255, 255, 255], "center");
      const lines = wrap(step, right - MARGIN - 30);
      write(lines, MARGIN + 28, y, BODY, "normal", textInk);
      y += Math.max(1, lines.length) * BODY * 1.35 + 10;
    });

    if (form.countryNumbers) y = emergencyBlock(y + 10);

    y = heading("Print tips", y + 6, 18, TEAL);
    for (const tip of PRINT_TIPS) {
      const lines = wrap(tip, right - MARGIN - 18, BODY - 1);
      doc.setFillColor(...tint(AMBER, mono));
      doc.circle(MARGIN + 4, y - 4, 2.4, "F");
      write(lines, MARGIN + 16, y, BODY - 1, "normal", textInk);
      y += Math.max(1, lines.length) * (BODY - 1) * 1.35 + 6;
    }

    y += 10;
    write(
      wrap("More free safety sheets for your family: accesslabsapps.com/safety-printables", right - MARGIN, BODY, "bold"),
      MARGIN,
      y,
      BODY,
      "bold",
      tint(TEAL, mono)
    );
  };

  buildSheetPage();
  buildCardsPage();
  buildGuidePage();

  // Footer on every page, exactly in the requested shape.
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FOOTER_SIZE);
    doc.setTextColor(...(mono ? [0, 0, 0] : [120, 130, 130]));
    doc.text(`${FOOTER_SITE} · ${form.title} · ${form.ages}`, pageW / 2, pageH - MARGIN / 2, {
      align: "center",
    });
  }

  return doc.output("blob");
}

export function safetyPdfFileName(form, paper, mode) {
  const paperName = paper === "letter" ? "us-letter" : "a4";
  const modeName = mode === "bw" ? "ink-saver" : "colour";
  return `${form.id}-${paperName}-${modeName}-3-pages.pdf`;
}