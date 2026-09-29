// Printable catalogue helpers: age bands for the printables grid, the skill
// filter labels, canonical paths and the shared URL for a printable's PDF.

import { AGE_BANDS, ageRangeOf } from "@/lib/bookFilters";

export const PRINTABLE_SKILLS = [
  { id: "colouring", label: "Colouring" },
  { id: "vocabulary", label: "Vocabulary" },
  { id: "writing", label: "Writing" },
  { id: "maths", label: "Maths" },
  { id: "feelings", label: "Feelings" },
  { id: "safety", label: "Safety" },
  { id: "activity sheet", label: "Activity sheets" },
];

export function skillLabel(id) {
  const found = PRINTABLE_SKILLS.find((s) => s.id === String(id || "").toLowerCase());
  return found ? found.label : String(id || "");
}

export function printablePath(printable) {
  return `/printables/${printable?.slug || printable?.id || ""}`;
}

// Age bands a printable suits (numeric fields first, then the "Ages 5-8" text).
export function printableAgeBands(printable) {
  const range = ageRangeOf(printable);
  if (!range) return [];
  return AGE_BANDS.filter((band) => range[0] <= band.max && range[1] >= band.min);
}

export function printableAgeText(printable) {
  const range = ageRangeOf(printable);
  return range ? `Ages ${range[0]}–${range[1]}` : "";
}

// The download link for a printable: an uploaded PDF when the admin provided
// one, otherwise the on-demand PDF endpoint. `grantKey` is only needed for the
// email-gated weekly printable.
export function printableFileUrl(printable, grantKey) {
  if (!printable) return "";
  const uploaded = String(printable.pdf_file || printable.downloadUrl || "").trim();
  if (uploaded) return uploaded;
  const base = `/functions/generatePrintablePdf?id=${encodeURIComponent(printable.id)}`;
  return grantKey ? `${base}&k=${encodeURIComponent(grantKey)}` : base;
}