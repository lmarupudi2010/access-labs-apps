// Vocabulary and helpers for the Family Safety Printables section. Kept in one
// place so the grid, its filters, the printable page and the admin all agree on
// the same categories, formats, audiences, languages, hazards and PDF variants.

import { AGE_BANDS, bandById, formatAgeRange, recordAgeRange } from "@/lib/ageBands";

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
  { value: "Spanish", label: "Spanish" },
  { value: "Hindi", label: "Hindi" },
  { value: "Arabic", label: "Arabic" },
  { value: "French", label: "French" },
  { value: "Portuguese", label: "Portuguese" },
  { value: "Chinese", label: "Chinese" },
  { value: "Telugu", label: "Telugu" },
];

// ISO-639-ish codes used for hreflang and font selection.
export const SP_LANG_CODES = {
  English: "en",
  Spanish: "es",
  Hindi: "hi",
  Arabic: "ar",
  French: "fr",
  Portuguese: "pt",
  Chinese: "zh",
  Telugu: "te",
};

export const SP_HAZARDS = [
  { value: "hurricane-cyclone-typhoon", label: "Hurricane / Cyclone / Typhoon" },
  { value: "flood-monsoon", label: "Flood / Monsoon" },
  { value: "heatwave", label: "Heatwave" },
  { value: "earthquake", label: "Earthquake" },
  { value: "tsunami", label: "Tsunami" },
  { value: "wildfire-bushfire", label: "Wildfire / Bushfire" },
  { value: "winter-storm", label: "Winter Storm" },
  { value: "power-outage", label: "Power Outage" },
  { value: "thunderstorm", label: "Thunderstorm" },
];

export const SP_SCOPES = [
  { value: "universal", label: "Universal" },
  { value: "hazard", label: "Seasonal hazard" },
  { value: "celebration", label: "Seasonal celebration" },
  { value: "regional", label: "Regional" },
];

export const SP_TRAFFIC_VARIANTS = [
  { value: "none", label: "Either side" },
  { value: "left", label: "Left-side traffic" },
  { value: "right", label: "Right-side traffic" },
];

export function languageOf(record) {
  return record?.language || "English";
}

export function langCodeOf(record) {
  return SP_LANG_CODES[languageOf(record)] || "en";
}

export function scopeLabel(value) {
  return SP_SCOPES.find((s) => s.value === value)?.label || "";
}

export function hazardLabel(value) {
  return SP_HAZARDS.find((h) => h.value === value)?.label || value || "";
}

export function trafficLabel(value) {
  return SP_TRAFFIC_VARIANTS.find((t) => t.value === value)?.label || "";
}

// A sheet written for one band of the site-wide list shows that band; a sheet
// that spans bands (or suits every age) shows its exact numeric range instead.
export function ageBadgeLabel(record) {
  const band = bandById(record?.age_band);
  return band ? band.label : ageLabel(record);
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

// The same five bands the rest of the site filters by, plus "all ages" for sheets
// that suit every band.
export const SP_AGE_BANDS = [
  { key: "all", label: "All ages" },
  ...AGE_BANDS.map((band) => ({ key: band.id, label: band.label, min: band.min, max: band.max })),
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
  const range = recordAgeRange(record);
  return range ? formatAgeRange(range[0], range[1]) : "All ages";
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

// A country filter narrows to sheets specific to that country plus universal
// sheets (which are useful everywhere). Regional sheets without a country match
// are hidden, so a visitor filtering for their country sees what applies to them.
function matchesCountry(record, selected) {
  if (!selected || !selected.length) return true;
  if (record?.scope === "universal") return true;
  const codes = record?.countries || [];
  if (codes.length) return codes.some((c) => selected.includes(c));
  return false;
}

// Empty filter arrays mean "no filter on this dimension".
export function matchesFilters(record, filters) {
  const {
    categories = [],
    bands = [],
    formats = [],
    audiences = [],
    languages = [],
    countries = [],
    hazards = [],
  } = filters || {};
  if (categories.length && !categories.includes(record.category)) return false;
  if (languages.length && !languages.includes(languageOf(record))) return false;
  if (formats.length && !formats.includes(record.format)) return false;
  if (audiences.length && !audiences.includes(record.audience)) return false;
  if (bands.length && !bands.some((band) => matchesBand(record, band))) return false;
  if (hazards.length && !(record.hazards || []).some((h) => hazards.includes(h))) return false;
  if (countries.length && !matchesCountry(record, countries)) return false;
  return true;
}

export function countActiveFilters(filters) {
  if (!filters) return 0;
  return (
    (filters.categories?.length || 0) +
    (filters.bands?.length || 0) +
    (filters.formats?.length || 0) +
    (filters.audiences?.length || 0) +
    (filters.languages?.length || 0) +
    (filters.countries?.length || 0) +
    (filters.hazards?.length || 0)
  );
}

// Unique country codes actually present across a set of records, mapped to
// {code, label} options for the Country filter. label falls back to the code
// when no Country record names it (e.g. before the table is seeded).
export function countryOptionsFrom(items, knownCountries = []) {
  const set = new Set();
  for (const it of items || []) {
    for (const c of it.countries || []) set.add(c);
  }
  const byCode = new Map(knownCountries.map((c) => [c.code, c.label]));
  return Array.from(set)
    .sort()
    .map((code) => ({ code, label: byCode.get(code) || code }));
}

export const PRINT_TIPS = [
  "Print at 100% scale — not “fit to page”, so the sizes stay true.",
  "Cards print best on thicker paper; laminate them for a school bag or wallet.",
  "The ink-saver version is outlines only, so children can colour it in themselves.",
  "Keep one copy on the fridge and one where the family already looks every day.",
];