import { jsPDF } from "jspdf";

// Builds a printable A4-landscape PDF for a WeeklyMenu record: a 7-day grid of
// four meals plus the dietitian intro, nutritional note, and tips. Keeps the
// layout within the page so long meal descriptions wrap instead of overflowing.
export function downloadWeeklyMenuPdf(menu) {
  if (!menu) return;
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentW = pageW - margin * 2;

  // Header band
  doc.setFillColor(45, 106, 106);
  doc.rect(0, 0, pageW, 64, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(menu.title || "Weekly Menu", margin, 30);
  if (menu.diet_name) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.text(menu.diet_name, margin, 50);
  }
  doc.setFontSize(9);
  doc.text("Nutrition Corner — Dietitian Advice", pageW - margin, 30, { align: "right" });
  doc.text("Access Labs Apps", pageW - margin, 50, { align: "right" });

  let y = 84;
  doc.setTextColor(28, 43, 42);

  if (menu.intro) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const introLines = doc.splitTextToSize(menu.intro, contentW);
    doc.text(introLines, margin, y);
    y += introLines.length * 13 + 8;
  }

  // Table header
  const cols = [
    { key: "day", label: "Day", w: 70 },
    { key: "breakfast", label: "Breakfast", w: (contentW - 70) / 4 },
    { key: "lunch", label: "Lunch", w: (contentW - 70) / 4 },
    { key: "snack", label: "Snack", w: (contentW - 70) / 4 },
    { key: "dinner", label: "Dinner", w: (contentW - 70) / 4 },
  ];
  doc.setFillColor(240, 239, 233);
  doc.rect(margin, y, contentW, 20, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  let x = margin;
  cols.forEach((c) => {
    doc.text(c.label, x + 6, y + 14);
    x += c.w;
  });
  y += 20;

  // Rows
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const rowH = 46;
  (menu.days || []).forEach((d, i) => {
    if (y + rowH > pageH - 120) {
      doc.addPage();
      y = margin;
    }
    if (i % 2 === 1) {
      doc.setFillColor(250, 249, 245);
      doc.rect(margin, y, contentW, rowH, "F");
    }
    x = margin;
    cols.forEach((c) => {
      const val = d[c.key] || "";
      const lines = doc.splitTextToSize(val, c.w - 12);
      doc.text(lines.slice(0, 4), x + 6, y + 14);
      x += c.w;
    });
    y += rowH;
    doc.setDrawColor(229, 227, 220);
    doc.line(margin, y, margin + contentW, y);
  });

  // Footer notes
  y += 14;
  if (y > pageH - 90) {
    doc.addPage();
    y = margin;
  }
  if (menu.nutritional_note) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("What this week delivers", margin, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const noteLines = doc.splitTextToSize(menu.nutritional_note, contentW);
    doc.text(noteLines, margin, y);
    y += noteLines.length * 12 + 10;
  }
  if (menu.tips) {
    if (y > pageH - 60) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Dietitian tips", margin, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const tipLines = doc.splitTextToSize(menu.tips, contentW);
    doc.text(tipLines, margin, y);
  }

  doc.save(`${(menu.title || "weekly-menu").replace(/\s+/g, "-").toLowerCase()}.pdf`);
}