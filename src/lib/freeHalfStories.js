import { AGE_BANDS, bandForLowestAge } from "@/lib/ageBands";
import { isColoringBook } from "@/lib/coloringBooks";

// How many stories each age band shows on Free half stories.
export const FREE_HALF_PER_BAND = 3;

// Monday-based week count in UTC, from a fixed Monday (5 Jan 1970).
// The same instant maps to the same week for every visitor.
export function utcWeekIndex(date = new Date()) {
  const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const firstMonday = Date.UTC(1970, 0, 5);
  return Math.floor((day - firstMonday) / (7 * 24 * 60 * 60 * 1000));
}

// Three stories for each age band. Titles are sorted, then the week number
// slides the window forward by three, wrapping inside the band. Nothing is
// pinned to a particular title.
export function freeHalfStoriesByBand(books, date = new Date()) {
  const week = utcWeekIndex(date);
  return AGE_BANDS.map((band) => {
    const pool = (books || [])
      .filter((book) => !isColoringBook(book) && bandForLowestAge(book) === band.id)
      .slice()
      .sort((a, b) => {
        const byTitle = String(a.title || "").localeCompare(String(b.title || ""));
        if (byTitle !== 0) return byTitle;
        return String(a.id || "").localeCompare(String(b.id || ""));
      });
    if (!pool.length) return null;
    const start = (week * FREE_HALF_PER_BAND) % pool.length;
    const picked = [];
    const count = Math.min(FREE_HALF_PER_BAND, pool.length);
    for (let i = 0; i < count; i += 1) picked.push(pool[(start + i) % pool.length]);
    return { id: band.id, label: band.label, books: picked };
  }).filter(Boolean);
}

// The first half of a page list, rounded up so a short book still opens.
export function firstHalfPages(pages) {
  const story = (pages || []).filter((page) => Number(page?.pageNumber) > 0);
  const keep = Math.max(story.length ? 1 : 0, Math.ceil(story.length / 2));
  return story.slice(0, keep);
}
