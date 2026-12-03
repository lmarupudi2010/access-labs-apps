// The three reading stages a parent reads on a card: Easy, Growing, Confident.
// They are worked out from the book's own age band (0–5 Easy, 6–8 Growing,
// 9–12 Confident) unless an admin has stored one on the record. This is a
// different thing from reading_level, which stays the 1–12 scale.

import { recordAgeRange } from "@/lib/ageBands";
import { clampLevel } from "@/lib/readingLevels";

export const STAGE_BANDS = [
  { id: "Easy", label: "Easy", ages: "Ages 0–5" },
  { id: "Growing", label: "Growing", ages: "Ages 6–8" },
  { id: "Confident", label: "Confident", ages: "Ages 9–12" },
];

export const STAGE_IDS = STAGE_BANDS.map((band) => band.id);

// The stage a book belongs in: the one stored on the record, otherwise the one
// its age band falls in, otherwise (for a book with no age at all) the one its
// 1–12 reading level falls in. Empty when the record supports neither.
export function stageForBook(book) {
  const stored = String(book?.level_band || "").trim();
  if (STAGE_IDS.includes(stored)) return stored;

  const range = recordAgeRange(book);
  if (range) {
    if (range[1] <= 5) return "Easy";
    if (range[1] <= 8) return "Growing";
    return "Confident";
  }

  const level = clampLevel(book?.reading_level);
  if (level) return level <= 4 ? "Easy" : level <= 8 ? "Growing" : "Confident";
  return "";
}

export function stageLabel(id) {
  return STAGE_BANDS.find((band) => band.id === id)?.label || "";
}

export function stageAges(id) {
  return STAGE_BANDS.find((band) => band.id === id)?.ages || "";
}

// The library filter: does a book's stage fall in any selected stage?
export function matchesStages(book, ids) {
  if (!ids?.length) return false;
  const stage = stageForBook(book);
  return !!stage && ids.includes(stage);
}

// How many books sit in each stage, so an option only appears when it holds
// something and never leads to an empty grid.
export function stageCounts(books) {
  const counts = Object.fromEntries(STAGE_IDS.map((id) => [id, 0]));
  for (const book of books || []) {
    const stage = stageForBook(book);
    if (stage) counts[stage] += 1;
  }
  return counts;
}