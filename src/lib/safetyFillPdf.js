// Browser-only sheet builder for the Family Safety Printables fill-in tools.
//
// Everything is drawn locally with jsPDF from the values in component state —
// there is no upload, no fetch and no server round trip anywhere in this file
// or the page that uses it. Design rules: 12 mm margins, body text at least
// 14 pt, page headings at least 24 pt, an icon beside every instruction, card
// layouts at 85 x 54 mm with crop marks, ink-saver versions drawn in outlines
// only, and a footer on every page.
import { jsPDF } from "jspdf";

const PT_PER_MM = 2.83465;
const MARGIN = 12 * PT_PER_MM;
const BODY = 14;
const HEADING = 26;
const CARD_TITLE = 16;
const FOOTER_SIZE = 12;
const LABEL_W = 168;
const CARD_W = 85 * PT_PER_MM;
const CARD_H = 54 * PT_PER_MM;
const FOOTER_SITE = "accesslabsapps.com";

const TEAL = [45, 106, 106];
const CORAL = [168, 69, 52];
const AMBER = [233, 162, 59];
const INK = [28, 43, 42];
const RULE = [205, 205, 205];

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

export function buildSafetyPdf({ form, values = {}, country, paper = "a4", mode = "colour" }) {
  const mono = mode === "bw";
  const doc = new jsPDF({ unit: "pt", format: paper === "letter" ? "letter" : "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const right = pageW - MARGIN;
  const bottom = pageH - MARGIN - 20;
  const textInk = mono ? [0, 0, 0] : INK;

  const wrap = (text, width) => doc.splitTextToSize(String(text || ""), width);

  const write = (lines, x, y, size, style, rgb, align) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    if (align) doc.text(lines, x, y, { align });
    else doc.text(lines, x, y);
  };

  const heading = (text, y, size = HEADING, rgb = TEAL) => {
    const lines = wrap(text, right - MARGIN);
    write(lines, MARGIN, y, size, "bold", tint(rgb, mono));
    return y + lines.length * size * 1.18;
  };

  const instruction = (text, y, kind) => {
    const lines = wrap(text, right - MARGIN - 26);
    drawIcon(doc, kind, MARGIN, y - BODY * 0.95, 17, AMBER, mono);
    write(lines, MARGIN + 26, y, BODY, "normal", textInk);
    return y + Math.max(1, lines.length) * BODY * 1.3 + 6;
  };

  const row = (label, value, y) => {
    write(label, MARGIN, y, BODY, "bold", textInk);
    const shown = String(value || "").trim() || " ";
    const lines = wrap(shown, right - MARGIN - LABEL_W);
    write(lines, MARGIN + LABEL_W, y, BODY, "normal", textInk);
    const height = Math.max(1, lines.length) * BODY * 1.25;
    doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
    doc.setLineWidth(0.7);
    doc.line(MARGIN, y + height + 1, right, y + height + 1);
    return y + height + 14;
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
      write(number.label, MARGIN + 40, cursor, BODY, "normal", textInk);
      const value = (values[number.key] || number.value || "").trim();
      write(value, right - 16, cursor, BODY + 4, "bold", tint(CORAL, mono));
      cursor += BODY * 1.5;
    }
    return y + boxH + 12;
  };

  // ── Full-page sheets ──────────────────────────────────────────────────────
  const buildSheet = () => {
    let y = MARGIN + HEADING;
    y = heading(form.title, y);
    y = instruction(form.blurb, y + 4, form.sections[0]?.icon || "check") + 4;

    if (form.countryNumbers) y = emergencyBlock(y + 6);

    for (const section of form.sections) {
      const needed = 80 + section.fields.length * (BODY * 2.6);
      if (y + needed > bottom) {
        doc.addPage();
        y = MARGIN + BODY;
      }
      y = heading(section.title, y + 10, 20, TEAL);
      for (const f of section.fields) {
        if (y + BODY * 2.6 > bottom) {
          doc.addPage();
          y = MARGIN + BODY;
        }
        y = row(f.label, values[f.key], y + 6);
      }
      y += 6;
    }
  };

  // ── 85 x 54 mm cards with crop marks ──────────────────────────────────────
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

  const buildCards = () => {
    const fields = (form.cardFields || [])
      .map((key) => (form.sections || []).flatMap((s) => s.fields || []).find((f) => f.key === key))
      .filter(Boolean);
    const perPage = 2;
    const gap = 14 * PT_PER_MM;

    for (let page = 0; page < perPage; page += 1) {
      if (page > 0) doc.addPage();
      const x = MARGIN;
      const y = MARGIN + page * (CARD_H + gap);
      doc.setDrawColor(...tint(TEAL, mono));
      doc.setLineWidth(1.1);
      doc.roundedRect(x, y, CARD_W, CARD_H, 10, 10, "S");
      cropMarks(x, y);

      drawIcon(doc, "heart", x + 12, y + 10, 18, CORAL, mono);
      write(form.cardTitle || form.title, x + 38, y + 24, CARD_TITLE, "bold", tint(TEAL, mono));

      let cy = y + 44;
      const limit = y + CARD_H - 8;
      for (const f of fields) {
        const value = String(values[f.key] || "").trim();
        if (!value) continue;
        if (cy > limit) break;
        if (form.cardCompact) {
          // Compact card: one line per entry, the number flush right, so more
          // people and the emergency number all fit on a 54 mm card.
          write(f.label, x + 12, cy, BODY - 3, "normal", tint([110, 120, 120], mono));
          write(value, x + CARD_W - 12, cy, BODY - 2, "bold", textInk, "right");
          cy += BODY * 1.5;
          continue;
        }
        write(f.label, x + 12, cy, BODY - 2, "normal", tint([110, 120, 120], mono));
        const lines = wrap(value, CARD_W - 24);
        write(lines, x + 12, cy + BODY, BODY, "bold", textInk);
        cy += BODY + Math.max(1, lines.length) * BODY * 1.2 + 3;
      }

      if (form.countryNumbers) {
        const numbers = (country?.numbers || []).filter((n) => (values[n.key] || n.value || "").trim());
        if (numbers.length && cy <= limit) {
          const line = numbers
            .map((n) => `${n.label} ${(values[n.key] || n.value).trim()}`)
            .join("   ·   ");
          write(wrap(line, CARD_W - 24), x + 12, limit - 2, BODY - 2, "bold", tint(CORAL, mono));
        }
      }
    }
  };

  if (form.layout === "cards") buildCards();
  else buildSheet();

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
  return `${form.id}-${paperName}-${modeName}.pdf`;
}