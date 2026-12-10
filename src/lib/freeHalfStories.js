export {
  FREE_HALF_PER_BAND,
  utcWeekIndex,
  freeHalfStoriesByBand,
  isFreeHalfBook,
} from "../../base44/shared/freeHalfAllowlist.js";

// The first half of a page list, rounded up so a short book still opens.
export function firstHalfPages(pages) {
  const story = (pages || []).filter((page) => Number(page?.pageNumber) > 0);
  const keep = Math.max(story.length ? 1 : 0, Math.ceil(story.length / 2));
  return story.slice(0, keep);
}
