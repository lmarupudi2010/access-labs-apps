import { jsPDF } from "jspdf";

// One PDF of a single class's Reading Check scores: accuracy, words per minute
// and comprehension, one row per student. Built only from the rows the teacher's
// own class handed in, so it can never carry another classroom's scores.

const PAGE_W = 210;
const PAGE_H = 297;
const M = 18;
const TABLE_W = PAGE_W - M * 2;
const HEAD_Y = 52;
const ROW_H = 9;
const FOOT_Y = PAGE_H - 16;

const TEAL = [45, 106, 106];
const INK = [28, 43, 42];
const MUTED = [92, 107, 106];
const LINE = [205, 210, 206];

const COLUMNS = [
  { label: "Student", width: 58 },
  { label: "Checked", width: 28 },
  { label: "Accuracy", width: 26 },
  { label: "Words per minute", width: 36 },
  { label: "Comprehension", width: 26 },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayText(iso) {
  const [year, month, day] = String(iso || "").split("-");
  if (!year || !month || !day) return "—";
  return `${Number(day)} ${MONTHS[Number(month) - 1] || ""} ${year}`.trim();
}

function shortName(text, max = 26) {
  const value = String(text || "").trim() || "Student";
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function columnX() {
  const xs = [];
  let x = M;
  for (const column of COLUMNS) {
    xs.push(x);
    x += column.width;
  }
  return xs;
}

function drawHeader(doc, meta, checked, total) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(...TEAL);
  doc.text("Reading Check scores", M, 26);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  const subtitle = [meta.className || "Class", meta.teacherName ? `Teacher: ${meta.teacherName}` : null]
    .filter(Boolean)
    .join("  ·  ");
  doc.text(subtitle, M, 33);

  doc.setFontSize(9);
  doc.text(
    `Accuracy, words per minute and comprehension. ${checked} of ${total} students checked.`,
    M,
    40
  );

  doc.setDrawColor(...LINE);
  doc.line(M, 45, PAGE_W - M, 45);
}

function drawTableHead(doc) {
  const xs = columnX();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  COLUMNS.forEach((column, i) => doc.text(column.label.toUpperCase(), xs[i], HEAD_Y));
  doc.setDrawColor(...LINE);
  doc.line(M, HEAD_Y + 2, M + TABLE_W, HEAD_Y + 2);
}

function drawRow(doc, row, y) {
  const xs = columnX();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(shortName(row.nickname), xs[0], y + 5.5);

  const hasCheck = Boolean(row.checkedOn);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...(hasCheck ? INK : MUTED));
  doc.text(hasCheck ? dayText(row.checkedOn) : "Not checked", xs[1], y + 5.5);

  const values = hasCheck
    ? [`${row.accuracyPct}%`, `${row.wordsPerMinute}`, `${row.comprehensionPct}%`]
    : ["—", "—", "—"];
  values.forEach((value, i) => doc.text(value, xs[i + 2], y + 5.5));

  doc.setDrawColor(...LINE);
  doc.line(M, y + ROW_H, M + TABLE_W, y + ROW_H);
}

function drawFooter(doc, className, page, pages) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(`Class only${className ? ` · ${className}` : ""}`, M, FOOT_Y);
  doc.text(`Page ${page} of ${pages}`, PAGE_W - M, FOOT_Y, { align: "right" });
}

// rows: [{ nickname, checkedOn, accuracyPct, wordsPerMinute, comprehensionPct }]
// — every student in the class, with null scores for a student not yet checked.
export function exportClassReadingCheckPdf({ className, teacherName, rows }) {
  const list = Array.isArray(rows) ? rows : [];
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  const perPage = Math.max(1, Math.floor((FOOT_Y - 8 - HEAD_Y - 6) / ROW_H));
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const checked = list.filter((row) => row.checkedOn).length;

  for (let page = 0; page < pages; page += 1) {
    if (page > 0) doc.addPage();
    drawHeader(doc, { className, teacherName }, checked, list.length);
    drawTableHead(doc);
    list.slice(page * perPage, (page + 1) * perPage).forEach((row, i) => {
      drawRow(doc, row, HEAD_Y + 6 + i * ROW_H);
    });
    drawFooter(doc, className, page + 1, pages);
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const name = `${className || "class"}-reading-check-scores`
    .replace(/\s+/g, "-")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
  doc.save(`${name}-${stamp}.pdf`);
  return { students: list.length, checked };
}