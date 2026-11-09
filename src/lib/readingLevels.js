// One authority for the reading-level scale parents see. A book's level and a
// child's placed level are both integers 1–12 on this scale; everything that
// names a level (badges, filters, the placement result, the admin table) reads
// the band names from here, so no two screens can drift apart.

export const LEVEL_BANDS = [
  { id: "1-2", name: "First Words", min: 1, max: 2 },
  { id: "3-4", name: "Early Reader", min: 3, max: 4 },
  { id: "5-6", name: "Developing Reader", min: 5, max: 6 },
  { id: "7-8", name: "Confident Reader", min: 7, max: 8 },
  { id: "9-10", name: "Independent Reader", min: 9, max: 10 },
  { id: "11-12", name: "Advanced Reader", min: 11, max: 12 },
];

export const LEVELS = Array.from({ length: 12 }, (_, i) => i + 1);

// A level is an integer 1–12 or nothing at all — never a guess from a label.
export function clampLevel(value) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 1 ? Math.min(12, n) : null;
}

export function levelOf(book) {
  return clampLevel(book?.reading_level);
}

export function bandOfLevel(level) {
  const n = clampLevel(level);
  if (!n) return null;
  return LEVEL_BANDS.find((band) => n >= band.min && n <= band.max) || null;
}

export function levelName(level) {
  return bandOfLevel(level)?.name || "";
}

// "Early Reader (Level 4)" — the form parents read on the profile and in the
// placement result.
export function levelLabel(level) {
  const n = clampLevel(level);
  if (!n) return "";
  return `${levelName(n)} (Level ${n})`;
}

// "Early Reader · L4" — the compact form a card or badge has room for.
export function levelBadgeText(level) {
  const n = clampLevel(level);
  if (!n) return "";
  return `${levelName(n)} · L${n}`;
}

// Library filter: does a book's level fall inside any selected band?
export function matchesLevelBands(level, bandIds) {
  const n = clampLevel(level);
  if (!n || !bandIds?.length) return false;
  return bandIds.some((id) => {
    const band = LEVEL_BANDS.find((b) => b.id === id);
    return band && n >= band.min && n <= band.max;
  });
}