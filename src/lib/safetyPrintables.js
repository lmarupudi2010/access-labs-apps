// Vocabulary and helpers for the Family Safety Printables section. Kept in one
// place so the grid, its filters, the printable page and the admin all agree on
// the same categories, formats, audiences and PDF variants.

export const SP_CATEGORIES = [
  "Emergency & Contacts",
  "Safe Adults",
  "Home & Fire",
  "Online & Screens",
  "Body Safety",
  "Outdoors & Road",
  "Caregiver Info",
  "Habit Charts",
  "Book Companions",
  "India Seasonal Safety",
];

// Languages a sheet can be written in. Records created before the field existed
// carry no value and count as English.
export const SP_LANGUAGES = [
  { value: "English", label: "English" },
  { value: "Telugu", label: "Telugu" },
  { value: "Hindi", label: "Hindi" },
];

export function languageOf(record) {
  return record?.language || "English";
}

// A sheet written for one school-age band shows that band; sheets that span
// bands (or suit every age) keep the numeric range.
export function ageBadgeLabel(record) {
  const band = record?.age_band;
  if (!band) return ageLabel(record);
  return `Ages ${String(band).replace("-", "–")}`;
}

export const SP_FORMATS = [
  { value: "full_page", label: "Full page" },
  { value: "half_page", label: "Half page" },
  { value: "cards_4up", label: "4-up cards" },
  { value: "cards_6up", label: "6-up cards" },
  { value: "wallet_card", label: "Wallet card" },
];

export const SP_AUDIENCES = [
  { value: "parent", label: "Parent" },
  { value: "child", label: "Child" },
  { value: "family", label: "Family" },
  { value: "teacher", label: "Teacher" },
];

export const SP_PAPERS = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "US Letter" },
];

export const SP_MODES = [
  { value: "colour", label: "Colour" },
  { value: "bw", label: "Ink-saver (B&W)" },
];

// The four files an admin can hold for each printable.
export const SP_VARIANTS = [
  { key: "a4_colour", paper: "a4", mode: "colour", label: "A4 · Colour" },
  { key: "a4_bw", paper: "a4", mode: "bw", label: "A4 · Ink-saver" },
  { key: "letter_colour", paper: "letter", mode: "colour", label: "US Letter · Colour" },
  { key: "letter_bw", paper: "letter", mode: "bw", label: "US Letter · Ink-saver" },
];

export const SP_AGE_BANDS = [
  { key: "all", label: "All ages" },
  { key: "0-3", label: "0–3", min: 0, max: 3 },
  { key: "4-8", label: "4–8", min: 4, max: 8 },
  { key: "9-12", label: "9–12", min: 9, max: 12 },
  { key: "13+", label: "13 and up", min: 13, max: 99 },
];

export const variantKey = (paper, mode) => `${paper}_${mode}`;

export function variantUrl(record, key) {
  return (record && record[`pdf_${key}`]) || "";
}

export function hasVariant(record, key) {
  return Boolean(variantUrl(record, key));
}

export function variantCount(record, key) {
  const counts = (record && record.variant_downloads) || {};
  return Number(counts[key] || 0);
}

export function anyVariant(record) {
  return SP_VARIANTS.some((variant) => hasVariant(record, variant.key));
}

export function ageLabel(record) {
  const min = record?.age_min;
  const max = record?.age_max;
  if (min == null || max == null) return "All ages";
  return `Ages ${min}–${max}`;
}

export function formatLabel(value) {
  return SP_FORMATS.find((f) => f.value === value)?.label || "Printout";
}

export function audienceLabel(value) {
  return SP_AUDIENCES.find((a) => a.value === value)?.label || "";
}

// All-ages sheets suit every band, so they stay visible in any age filter.
function matchesBand(record, band) {
  if (band === "all") return true;
  const range = SP_AGE_BANDS.find((b) => b.key === band);
  if (!range) return true;
  if (record?.age_min == null || record?.age_max == null) return true;
  return record.age_min <= range.max && record.age_max >= range.min;
}

// Empty filter arrays mean "no filter on this dimension".
export function matchesFilters(record, filters) {
  const { categories = [], bands = [], formats = [], audiences = [], languages = [] } =
    filters || {};
  if (categories.length && !categories.includes(record.category)) return false;
  if (languages.length && !languages.includes(languageOf(record))) return false;
  if (formats.length && !formats.includes(record.format)) return false;
  if (audiences.length && !audiences.includes(record.audience)) return false;
  if (bands.length && !bands.some((band) => matchesBand(record, band))) return false;
  return true;
}

export function countActiveFilters(filters) {
  if (!filters) return 0;
  return (
    (filters.categories?.length || 0) +
    (filters.bands?.length || 0) +
    (filters.formats?.length || 0) +
    (filters.audiences?.length || 0) +
    (filters.languages?.length || 0)
  );
}

export const PRINT_TIPS = [
  "Print at 100% scale — not “fit to page”, so the sizes stay true.",
  "Cards print best on thicker paper; laminate them for a school bag or wallet.",
  "The ink-saver version is outlines only, so children can colour it in themselves.",
  "Keep one copy on the fridge and one where the family already looks every day.",
];