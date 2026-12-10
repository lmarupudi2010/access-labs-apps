import { jsPDF } from "jspdf";

// The differentiation pack for one printable: the sheet's grade band and
// standards, its support, core and challenge versions, and the answer key.
// Built in the browser from the pack the server generated, so nothing is stored
// and the file goes straight to the reader's own device.

const PAGE_W = 215.9;
const PAGE_H = 279.4;
const M = 18;
const WIDTH = PAGE_W - M * 2;
const FOOT = 14;

const TEAL = [45, 106, 106];
const AMBER = [176, 138, 62];
const INK = [28, 43, 42];
const MUTED = [92, 107, 106];
const LINE = [205, 210, 206];

function ensure(state, height) {
  if (state.y + height <= PAGE_H - M - FOOT) return;
  state.doc.addPage();
  state.y = M;
}

function write(state, value, options = {}) {
  const {
    size = 11,
    style = "normal",
    color = INK,
    gap = 2.6,
    indent = 0,
    leading = 1.4,
  } = options;
  const { doc } = state;
  doc.setFont("helvetica", style);
  doc.setFontSize(size);
  doc.setTextColor(color[0], color[1], color[2]);
  const step = size * 0.3528 * leading;
  const rows = doc.splitTextToSize(String(value || ""), WIDTH - indent);
  rows.forEach((row) => {
    ensure(state, step);
    doc.text(row, M + indent, state.y);
    state.y += step;
  });
  state.y += gap;
}

function rule(state, gap = 4) {
  ensure(state, 4);
  state.doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
  state.doc.setLineWidth(0.3);
  state.doc.line(M, state.y, PAGE_W - M, state.y);
  state.y += gap;
}

function writingLines(state, count) {
  for (let i = 0; i < count; i += 1) {
    ensure(state, 12);
    state.doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
    state.doc.setLineWidth(0.25);
    state.doc.line(M, state.y + 6, PAGE_W - M, state.y + 6);
    state.y += 11;
  }
  state.y += 2;
}

function standardsLine(pack) {
  if (!pack.standards?.length) return "";
  return pack.standards.map((standard) => `${standard.code} (${standard.grade})`).join(" · ");
}

function drawCover(state, pack) {
  const { doc } = state;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(AMBER[0], AMBER[1], AMBER[2]);
  doc.text("ACCESS LABS APPS · DIFFERENTIATION PACK", M, state.y + 3);
  state.y += 12;

  write(state, pack.title, { size: 20, style: "bold", color: TEAL, gap: 2 });
  const meta = [pack.gradeBand, pack.skill?.label].filter(Boolean).join(" · ");
  write(state, meta, { size: 11, style: "bold", color: MUTED, gap: 4 });
  rule(state, 7);

  const standards = standardsLine(pack);
  if (standards) {
    write(state, "Standards practised", { size: 11, style: "bold", gap: 1.5 });
    write(state, standards, { size: 10.5, color: MUTED, gap: 4 });
    (pack.standards || []).forEach((standard) => {
      write(state, `${standard.code}: ${standard.description}`, { size: 9.5, color: MUTED, gap: 1.5, indent: 3 });
    });
    state.y += 3;
  }

  write(state, "How to use this pack", { size: 12, style: "bold", gap: 2 });
  write(
    state,
    "Print the sheet once for each version you need. Each version below is the same sheet with a different amount of support, so every child in the room works on the same task.",
    { size: 10.5, color: MUTED, gap: 3 }
  );

  (pack.versions || []).forEach((version) => {
    ensure(state, 26);
    write(state, `${version.label} version`, { size: 11, style: "bold", color: TEAL, gap: 1 });
    write(state, version.purpose, { size: 10, color: MUTED, gap: 3 });
  });

  state.y += 1;
  write(state, pack.answerKey?.label || "Answer key", { size: 11, style: "bold", gap: 1 });
  write(state, "On the last page, with what a secure answer looks like.", { size: 10, color: MUTED, gap: 2 });
}

function drawVersion(state, pack, version) {
  state.doc.addPage();
  state.y = M;

  write(state, `${version.label} version`, { size: 18, style: "bold", color: TEAL, gap: 1.5 });
  write(state, pack.title, { size: 11, style: "bold", color: MUTED, gap: 1 });
  const meta = [pack.gradeBand, pack.skill?.label].filter(Boolean).join(" · ");
  write(state, meta, { size: 10, color: MUTED, gap: 4 });
  rule(state, 6);

  write(state, version.summary, { size: 11.5, gap: 5 });

  write(state, "Steps", { size: 11, style: "bold", gap: 2 });
  (version.steps || []).forEach((step, index) => {
    write(state, `${index + 1}.  ${step}`, { size: 10.5, gap: 2, indent: 1, leading: 1.45 });
  });

  state.y += 3;
  write(state, "Name", { size: 9, style: "bold", color: MUTED, gap: 0 });
  ensure(state, 10);
  state.doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
  state.doc.setLineWidth(0.3);
  state.doc.line(M + 13, state.y + 3, M + 88, state.y + 3);
  state.doc.text("Date", M + 98, state.y);
  state.doc.line(M + 110, state.y + 3, PAGE_W - M, state.y + 3);
  state.y += 12;

  write(state, "Notes for the grown-up", { size: 10, style: "bold", color: MUTED, gap: 2 });
  writingLines(state, 4);
}

function drawAnswerKey(state, pack) {
  state.doc.addPage();
  state.y = M;

  write(state, pack.answerKey?.label || "Answer key", { size: 18, style: "bold", color: TEAL, gap: 1.5 });
  write(state, pack.title, { size: 11, style: "bold", color: MUTED, gap: 1 });
  write(state, pack.gradeBand || "", { size: 10, color: MUTED, gap: 4 });
  rule(state, 6);

  if (pack.answerKey?.note) {
    write(state, pack.answerKey.note, { size: 10, color: MUTED, gap: 5 });
  }

  (pack.answerKey?.items || []).forEach((item, index) => {
    write(state, `${index + 1}.  ${item}`, { size: 11, gap: 3.5, indent: 1, leading: 1.45 });
  });

  state.y += 4;
  write(state, "Marking note", { size: 10, style: "bold", color: MUTED, gap: 2 });
  write(
    state,
    "Accept any answer a child can explain in their own words and that fits the sheet's task. The wording here is a model, not the only right answer.",
    { size: 10, color: MUTED, gap: 2 }
  );
}

function stampFooters(doc, pack) {
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(140, 150, 148);
    doc.text("Access Labs Apps · differentiation pack", M, PAGE_H - 8);
    const right = pack.slug ? `accesslabsapps.com/printables/${pack.slug}` : "accesslabsapps.com";
    doc.text(right, PAGE_W - M, PAGE_H - 8, { align: "right" });
    doc.text(`${page} / ${total}`, PAGE_W / 2, PAGE_H - 8, { align: "center" });
  }
}

export function buildPackPdf(pack) {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const state = { doc, y: M };

  drawCover(state, pack);
  (pack.versions || []).forEach((version) => drawVersion(state, pack, version));
  drawAnswerKey(state, pack);
  stampFooters(doc, pack);

  return doc;
}

export function downloadPack(pack) {
  const doc = buildPackPdf(pack);
  const name = String(pack?.slug || "printable").trim() || "printable";
  doc.save(`${name}-pack.pdf`);
  return { pages: doc.getNumberOfPages() };
}

export default downloadPack;