// The generated filled-PDF sheet: a clean "My <Printable>" record of the
// family's own entries — not an overlay of the original artwork.
import { jsPDF } from "jspdf";
import { filledPdfSections, pdfFileName } from "@/lib/printableFill";

export function buildFilledPdfBlob(form, entries) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 56;
  let y = margin;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(`My ${form.title}`, margin, y);
  y += 18;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(120);
  doc.text(
    `Saved from Access Labs Apps · ${new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })}`,
    margin,
    y
  );
  doc.setTextColor(20);
  y += 26;

  filledPdfSections(form, entries).forEach((section) => {
    if (y > pageHeight - margin - 50) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(section.title, margin, y);
    y += 8;
    doc.setDrawColor(215);
    doc.line(margin, y, pageWidth - margin, y);
    y += 17;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    section.rows.forEach((row) => {
      const lines = doc.splitTextToSize(
        `${row.label}:  ${row.value || "—"}`,
        pageWidth - margin * 2 - 8
      );
      if (y + lines.length * 15 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(lines, margin + 4, y);
      y += lines.length * 15 + 4;
    });
    y += 14;
  });

  return doc.output("blob");
}

// Hand the sheet straight to the browser as a download. Built entirely on the
// device — no upload, no account, nothing sent anywhere.
export function downloadFilledPdfBlob(form, entries) {
  const blob = buildFilledPdfBlob(form, entries);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = pdfFileName(form);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}