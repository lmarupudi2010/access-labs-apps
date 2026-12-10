// The Spanish age wording used by the Spanish library, read from the record's
// own age fields. Nothing is invented: a book with no age on it gets no label.
export const SPANISH_AGE_BANDS = [
  { id: "0-2", label: "0 a 2 años", min: 0, max: 2 },
  { id: "3-5", label: "3 a 5 años", min: 3, max: 5 },
  { id: "6-8", label: "6 a 8 años", min: 6, max: 8 },
  { id: "9-12", label: "9 a 12 años", min: 9, max: 12 },
  { id: "13+", label: "13 años o más", min: 13, max: 99 },
];

// The youngest age a book is written for, from age_min when it is stored,
// otherwise from the digits of its own ageRange text. Null when it has neither.
export function youngestAge(book) {
  const min = Number(book?.age_min);
  if (Number.isFinite(min) && min >= 0) return min;
  const match = String(book?.ageRange || "").match(/\d+/);
  return match ? Number(match[0]) : null;
}

// The one band a book belongs to, decided by its youngest age.
export function spanishBandOf(book) {
  const age = youngestAge(book);
  if (age == null) return null;
  return SPANISH_AGE_BANDS.find((band) => age >= band.min && age <= band.max)?.id || null;
}

// "3 a 5 años", "5 años", "13 años o más" — from the record's own numbers.
export function spanishAgeLabel(book) {
  const low = Number(book?.age_min);
  const high = Number(book?.age_max);
  const hasLow = Number.isFinite(low) && low > 0;
  const hasHigh = Number.isFinite(high) && high > 0 && high >= low;
  if (hasLow && low >= 13 && (!hasHigh || high >= 99)) return `${low} años o más`;
  if (hasLow && hasHigh) return low === high ? `${low} años` : `${low} a ${high} años`;
  const text = String(book?.ageRange || "");
  const pair = text.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i);
  if (pair) return `${Number(pair[1])} a ${Number(pair[2])} años`;
  const plus = text.match(/(\d+)\s*\+/);
  if (plus) return `${Number(plus[1])} años o más`;
  const single = text.match(/\d+/);
  return single ? `${Number(single[0])} años` : "";
}