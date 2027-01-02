// One age-band system for the whole site.
//
// Every filter, badge, starter pack, nutrition guide, safety sheet and child
// profile reads its bands from this file, so no screen can invent a band that
// another screen contradicts. A book keeps its own exact range — "Ages 5–10" —
// and belongs to the one band its lowest age falls in. Bands are written with an en
// dash (0–2, 3–5, 6–8, 9–12, 13+) everywhere they are shown.

export const AGE_BANDS = [
  { id: "0-2", label: "Ages 0–2", min: 0, max: 2 },
  { id: "3-5", label: "Ages 3–5", min: 3, max: 5 },
  { id: "6-8", label: "Ages 6–8", min: 6, max: 8 },
  { id: "9-12", label: "Ages 9–12", min: 9, max: 12 },
  { id: "13+", label: "Ages 13+", min: 13, max: 99 },
];

export const AGE_BAND_IDS = AGE_BANDS.map((band) => band.id);
export const AGE_BAND_LABELS = Object.fromEntries(AGE_BANDS.map((band) => [band.id, band.label]));

// Shared links and older records still carry the narrower bands these replaced
// (0–3, 3–4, 4–7, 8–10, 11–13 …). Each resolves to the standard band it sits in,
// so an old link filters instead of silently doing nothing.
const LEGACY_BANDS = {
  "0-3": "0-2",
  "1-3": "0-2",
  "3-4": "3-5",
  "3-6": "3-5",
  "3-7": "3-5",
  "4-5": "3-5",
  "4-6": "3-5",
  "4-7": "3-5",
  "4-8": "3-5",
  "5-6": "3-5",
  "5-7": "6-8",
  "5-8": "6-8",
  "5-10": "6-8",
  "6-9": "6-8",
  "7-8": "6-8",
  "7-9": "6-8",
  "8-9": "6-8",
  "8-10": "6-8",
  "9-10": "9-12",
  "9-11": "9-12",
  "10-12": "9-12",
  "10-13": "9-12",
  "11-13": "9-12",
  "12-13": "13+",
};

export function bandById(id) {
  if (id == null || id === "") return null;
  // A "+" in a query string is read as a space, so age=13+ arrives as "13".
  // That is the open 13+ band. Leaving it unmatched dropped the filter and
  // showed the whole library.
  const compact = String(id).trim().replace(/\s+/g, "");
  if (!compact) return null;
  const key = compact === "13" ? "13+" : LEGACY_BANDS[compact] || compact;
  return AGE_BANDS.find((band) => band.id === key) || null;
}

export function bandLabel(id) {
  return AGE_BAND_LABELS[id] || bandById(id)?.label || "";
}

// "Ages 5–10" from a numeric range. A range that reaches the top band's edge is
// written as "13+" rather than "13–99", and a single year as "Age 5".
export function formatAgeRange(min, max) {
  const low = Number(min);
  const high = Number(max);
  if (!Number.isFinite(low) || !Number.isFinite(high)) return "";
  if (high >= 18) return `Ages ${low}+`;
  if (low === high) return `Age ${low}`;
  return `Ages ${low}–${high}`;
}

// Numbers when the record has them, then the "Ages 3-7" text it was imported
// with, then the single band it is filed under. Null when the record says
// nothing about age.
export function parseAgeRangeText(text) {
  const value = String(text || "");
  const pair = value.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i);
  if (pair) return [Number(pair[1]), Number(pair[2])];
  // "Ages 13+" is open-ended: the top of the range is the last band's edge, so
  // it reads as "Ages 13+" rather than as the single year 13.
  const plus = value.match(/(\d+)\s*\+/);
  if (plus) return [Number(plus[1]), 99];
  const single = value.match(/(\d+)/);
  if (single) return [Number(single[1]), Number(single[1])];
  return null;
}

// A number, or NaN when the field is empty. Number(null) and Number("") are 0,
// which would silently file a book with no age at all under "Age 0" — the one
// thing an age filter must never do.
function numberOf(value) {
  if (value === null || value === undefined || value === "") return NaN;
  return Number(value);
}

export function recordAgeRange(record) {
  const min = numberOf(record?.age_min);
  const max = numberOf(record?.age_max);
  if (Number.isFinite(min) && Number.isFinite(max) && min >= 0 && max >= min) return [min, max];

  const band = bandById(record?.age_band) || bandById(record?.ageGroup);
  if (band) return [band.min, band.max];

  const fromText = parseAgeRangeText(record?.ageRange);
  if (fromText) return fromText;

  const stored = String(record?.age_band || "").match(/(\d+)\s*(?:-|–|—)\s*(\d+)/);
  return stored ? [Number(stored[1]), Number(stored[2])] : null;
}

export function ageText(record) {
  const range = recordAgeRange(record);
  return range ? formatAgeRange(range[0], range[1]) : "";
}

export function rangeOverlapsBand(range, bandId) {
  const band = bandById(bandId);
  if (!range || !band) return false;
  return range[0] <= band.max && range[1] >= band.min;
}

// The one standard band a record belongs in: the band its lowest age falls in, so a
// book for ages 5–10 is a 3–5 book and never sits in three bands at once.
export function bandForLowestAge(record) {
  const range = recordAgeRange(record);
  if (!range) return null;
  // The Teens chip is ages 13–17. A lowest age of 18 or more is an adult title,
  // and a stored age past 21 is bad data rather than a teen book.
  if (range[0] > 21 || range[0] >= 18) return null;
  const band = AGE_BANDS.find((b) => range[0] >= b.min && range[0] <= b.max);
  return band ? band.id : null;
}

// Every standard band a record belongs in — one band, taken from its lowest age.
export function bandsForRecord(record) {
  const id = bandForLowestAge(record);
  return id ? [id] : [];
}

// The lowest and highest age the records actually cover, for the site's own
// "for ages X to Y" promise. Null when there is nothing to count.
export function ageCoverage(records) {
  const ranges = (records || []).map(recordAgeRange).filter(Boolean);
  if (!ranges.length) return null;
  return {
    min: Math.min(...ranges.map((range) => range[0])),
    max: Math.min(13, Math.max(...ranges.map((range) => range[1]))),
  };
}