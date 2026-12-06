// Age-band and skill helpers for the printables catalogue. Age falls back to
// the ageRange text when the numeric fields are not filled in.
import { AGE_BANDS, formatAgeRange, recordAgeRange } from "@/lib/ageBands";

export const PRINTABLE_SKILLS = [
  { slug: "colouring", label: "Colouring" },
  { slug: "vocabulary", label: "Vocabulary" },
  { slug: "writing", label: "Writing" },
  { slug: "maths", label: "Maths" },
  { slug: "feelings", label: "Feelings" },
  { slug: "safety", label: "Safety" },
  { slug: "activity sheet", label: "Activity Sheets" },
];

// The site-wide bands, so a printable filters by the same ages a book does.
export const PRINTABLE_AGE_BANDS = AGE_BANDS.map((band) => ({
  slug: band.id,
  label: band.label,
  min: band.min,
  max: band.max,
}));

export function skillLabel(slug) {
  const match = PRINTABLE_SKILLS.find((s) => s.slug === String(slug || "").toLowerCase());
  return match ? match.label : slug || "";
}

function ageBounds(printable) {
  return recordAgeRange(printable) || [null, null];
}

export function printableAgeLabel(printable) {
  const range = recordAgeRange(printable);
  return range ? formatAgeRange(range[0], range[1]) : String(printable?.ageRange || "");
}

// Colouring and Coloring are the same skill. The stored value is "colouring";
// the coloring links say "Colouring". A coloring page filed only by category
// still belongs on that shelf.
export function matchesPrintableSkill(printable, skill) {
  const wanted = String(skill || "").trim().toLowerCase();
  if (!wanted) return true;
  const compact = wanted.replace(/[^a-z]/g, "");
  const stored = String(printable?.skill || "").trim().toLowerCase().replace(/[^a-z]/g, "");
  const category = String(printable?.category || "").trim().toLowerCase();
  if (compact === "colouring" || compact === "coloring") {
    return stored === "colouring" || stored === "coloring" || category === "coloring pages";
  }
  return String(printable?.skill || "").trim().toLowerCase() === wanted;
}

// Inclusive overlap between the printable's age span and a band.
export function matchesAgeBand(printable, bandSlug) {
  const band = PRINTABLE_AGE_BANDS.find((b) => b.slug === bandSlug);
  if (!band) return true;
  const [min, max] = ageBounds(printable);
  if (!min || !max) return false;
  return min <= band.max && max >= band.min;
}