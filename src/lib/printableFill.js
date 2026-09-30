// Helpers for the "Fill online + save to profile" flow: matching a printable
// to its field template and turning the family's entries into sheet rows.
import { PRINTABLE_FORMS } from "@/config/printableForms";

const normalize = (value) => (value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// The fill template for a printable, or null when it is download-only.
export function findPrintableForm(product) {
  const title = normalize(product?.title);
  if (!title) return null;
  return PRINTABLE_FORMS.find((form) => title.includes(form.match)) || null;
}

export function isFillable(product) {
  return Boolean(findPrintableForm(product));
}

// Every field of a template, in display order.
export function allFields(form) {
  return (form?.sections || []).flatMap((section) => section.fields || []);
}

// How many fields the family has filled in so far.
export function filledFieldCount(form, entries = {}) {
  return allFields(form).filter((field) => {
    const value = entries[field.key];
    return field.type === "checkbox"
      ? value === true
      : typeof value === "string" && value.trim() !== "";
  }).length;
}

// The sections and "Label: value" rows for the generated sheet. Ticked boxes
// read as Yes, unticked ones are left blank to write on.
export function filledPdfSections(form, entries = {}) {
  return (form?.sections || []).map((section) => ({
    title: section.title,
    rows: (section.fields || []).map((field) => {
      const value = entries[field.key];
      const text =
        field.type === "checkbox" ? (value === true ? "Yes" : "") : (value || "").toString().trim();
      return { label: field.label, value: text };
    }),
  }));
}

export function pdfFileName(form) {
  const slug = normalize(form?.title).replace(/\s+/g, "-");
  return `${slug || "printable"}-filled.pdf`;
}