// Shared helpers for the admin Teachers Pay Teachers preparation view.
// The flag strings mirror base44/shared/tpt.ts exactly, so a record's stored
// tpt_flags and the counts here always describe the same things.

export const TPT_FLAGS = {
  grades: "TO CONFIRM: grade levels",
  previewImages: "TO CONFIRM: preview images",
  price: "TO CONFIRM: price",
  subject: "TO CONFIRM: subject",
  file: "TO CONFIRM: file",
  resourceType: "TO CONFIRM: resource type",
  description: "TO CONFIRM: description",
  previewPdf: "TO CONFIRM: preview PDF not generated",
  thumbnail: "TO CONFIRM: square thumbnail not generated",
};

export const SUMMARY_FIELDS = [
  { key: TPT_FLAGS.grades, label: "Missing grade levels" },
  { key: TPT_FLAGS.previewImages, label: "No preview images" },
  { key: TPT_FLAGS.price, label: "Missing price" },
  { key: TPT_FLAGS.subject, label: "Unmapped subject" },
  { key: TPT_FLAGS.previewPdf, label: "Missing preview PDF" },
];

export function hasFlag(record, flag) {
  return (record?.tpt_flags || []).includes(flag);
}

export function summarize(records) {
  const rows = records || [];
  return SUMMARY_FIELDS.map(({ key, label }) => ({
    key,
    label,
    count: rows.filter((record) => hasFlag(record, key)).length,
  }));
}

// The files still to make, per printable — this is the checklist.
export function missingFiles(records) {
  return (records || [])
    .map((record) => {
      const missing = [];
      if (!record.preview_pdf_url) missing.push("3-page preview PDF");
      if (!record.thumbnail_square_url) missing.push("1000x1000 square thumbnail");
      return { id: record.id, title: record.title, missing };
    })
    .filter((row) => row.missing.length);
}

export function downloadCsv(text, filename = "safety-printables-tpt.csv") {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}