// Age-band and skill helpers for the printables catalogue. Age falls back to
// the ageRange text when the numeric fields are not filled in.

export const PRINTABLE_SKILLS = [
  { slug: "colouring", label: "Colouring" },
  { slug: "vocabulary", label: "Vocabulary" },
  { slug: "writing", label: "Writing" },
  { slug: "maths", label: "Maths" },
  { slug: "feelings", label: "Feelings" },
  { slug: "safety", label: "Safety" },
  { slug: "activity sheet", label: "Activity Sheets" },
];

export const PRINTABLE_AGE_BANDS = [
  { slug: "3-4", label: "Ages 3–4", min: 3, max: 4 },
  { slug: "5-6", label: "Ages 5–6", min: 5, max: 6 },
  { slug: "7-8", label: "Ages 7–8", min: 7, max: 8 },
  { slug: "9-10", label: "Ages 9–10", min: 9, max: 10 },
];

export function skillLabel(slug) {
  const match = PRINTABLE_SKILLS.find((s) => s.slug === String(slug || "").toLowerCase());
  return match ? match.label : slug || "";
}

function ageBounds(printable) {
  const min = Number(printable?.age_min);
  const max = Number(printable?.age_max);
  if (Number.isFinite(min) && Number.isFinite(max)) return [min, max];
  const text = String(printable?.ageRange || "");
  const pair = text.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i);
  if (pair) return [Number(pair[1]), Number(pair[2])];
  const plus = text.match(/(\d+)\s*\+/);
  if (plus) return [Number(plus[1]), 12];
  return [null, null];
}

export function printableAgeLabel(printable) {
  const [min, max] = ageBounds(printable);
  if (min && max) return `Ages ${min}–${max}`;
  return String(printable?.ageRange || "");
}

// Inclusive overlap between the printable's age span and a band.
export function matchesAgeBand(printable, bandSlug) {
  const band = PRINTABLE_AGE_BANDS.find((b) => b.slug === bandSlug);
  if (!band) return true;
  const [min, max] = ageBounds(printable);
  if (!min || !max) return false;
  return min <= band.max && max >= band.min;
}