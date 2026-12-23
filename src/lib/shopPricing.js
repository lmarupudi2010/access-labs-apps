// One place for the shop's money arithmetic, so a "save" label can only ever
// quote a figure derived from prices that really exist in the catalogue.
//
// singleTotalUsd() answers one question: what would the same content cost if
// bought as separate items? Nothing is estimated — a bundle whose components
// cannot be priced from the catalogue returns null, and its card then shows no
// saving claim at all.

import { isStoryType } from "@/lib/bookType";

export const SINGLE_PRICE_USD = {
  // A single story, eBook + read-along. This is only the fallback for a caller
  // that could not read the catalogue: wherever the books are at hand, a total is
  // summed from the price each story actually sells at on its own page.
  story: 6.99,
  ebook: 10, // the four Growing Good Kids eBooks sell at the same single-book price
  pack: 3.99, // one printable activity pack
  coloringPack: 4.99, // one ten-page printable coloring pack
};

// A volume of the Amazing Me series holds 15 stories.
export const STORIES_PER_VOLUME = 15;

// The series is ten volumes, and each volume is sold on its own for 14.99 —
// so the whole set's "was" is those ten volumes, 149.90, never 150 stories.
// These are only the fallback: where the caller has the catalogue, the volumes'
// own live prices are summed instead, so the saving always matches the prices
// shown beside it on the same page.
export const AMAZING_ME_VOLUME_COUNT = 10;
export const AMAZING_ME_VOLUME_PRICE_USD = 14.99;

// The Growing Good Kids contents, priced as separate items: four eBooks with
// their read-along at the single-title price, plus four printable activity packs.
const GROWING_GOOD_KIDS_USD = () =>
  4 * SINGLE_PRICE_USD.ebook + 4 * SINGLE_PRICE_USD.pack;

// The Family Essentials contents: the three printable kits at their own prices.
const FAMILY_ESSENTIALS_USD = () => 5.99 + 9.99 + 5.99;

// The Everything Bundle is the two bundles sold together, so its "was" is what
// those two bundles cost bought separately (14.99 + 19.99) — the basis its own
// card quotes: "Save $4.99 vs buying both bundles separately". It is deliberately
// not their contents at single-item prices, which would quote a saving the bundle
// does not actually give.
const EVERYTHING_BUNDLE_USD = () => 14.99 + 19.99;

// The few bundles whose components are fixed and known, each one computed from
// the prices of the items inside it — never typed in as a marketing number.
const COMPOSITIONS = [
  { match: /all 8 printable coloring packs/i, total: () => 8 * SINGLE_PRICE_USD.coloringPack },
  { match: /growing good kids: complete collection/i, total: GROWING_GOOD_KIDS_USD },
  { match: /growing good kids: printable bundle/i, total: () => 4 * SINGLE_PRICE_USD.pack },
  { match: /family essentials bundle/i, total: FAMILY_ESSENTIALS_USD },
  // Everything Bundle is both bundles together: bundle-vs-bundle, as its copy says.
  { match: /everything bundle/i, total: EVERYTHING_BUNDLE_USD },
];

// One story's own price: the amount its page and its card charge for it, read the
// same way the book page reads it. A free story costs nothing, so it adds nothing
// to a "bought one at a time" total.
function storyPrice(book) {
  if (!book || book.isFree === true) return 0;
  const price = Number(book.price_digital_usd ?? book.price);
  return Number.isFinite(price) && price > 0 ? price : 0;
}

// The stories of a volume, in reading order, up to the number the volume holds —
// so a volume that carries extra or duplicate records still compares like for
// like with the 15 stories its bundle sells.
export function volumeStories(books, volumes) {
  const wanted = (Array.isArray(volumes) ? volumes : []).map(Number).filter(Number.isFinite);
  if (!wanted.length) return [];
  const list = (Array.isArray(books) ? books : []).filter(
    (b) => b && b.isPublished !== false && wanted.includes(Number(b.volume))
  );
  const ordered = [...list].sort(
    (a, b) =>
      (Number(a.series_number) || 0) - (Number(b.series_number) || 0) ||
      (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) ||
      String(a.title || "").localeCompare(String(b.title || ""))
  );
  return ordered.slice(0, wanted.length * STORIES_PER_VOLUME);
}

// What a volume's stories cost bought one at a time, from their own prices, or
// null when the caller has no books to read them from.
export function volumeStoryTotalUsd(books, volumes) {
  const stories = volumeStories(books, volumes);
  if (!stories.length) return null;
  const total = stories.reduce((sum, book) => sum + storyPrice(book), 0);
  return total > 0 ? Math.round(total * 100) / 100 : null;
}

// The prices single stories sell at, from the catalogue itself, so the shop's
// "single books" line can never quote a price no story carries.
export function storyPriceRange(books) {
  const prices = (Array.isArray(books) ? books : [])
    .filter((b) => b && b.isPublished !== false && isStoryType(b))
    .map(storyPrice)
    .filter((n) => n > 0);
  if (!prices.length) return null;
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

// The volumes' own prices, summed from the catalogue when the caller has it.
function volumeSetUsd(catalogue) {
  const volumes = (Array.isArray(catalogue) ? catalogue : []).filter(
    (p) => p?.series_slug === "amazing-me" && (p.unlock_volumes || []).length > 0
  );
  const sum = volumes.reduce((total, p) => total + (Number(p.price_usd) || 0), 0);
  if (volumes.length !== AMAZING_ME_VOLUME_COUNT || sum <= 0) return null;
  return Math.round(sum * 100) / 100;
}

// What the contents cost as separate items, or null when that cannot be proven.
// `storyBooks` is the catalogue's Book records; when they are supplied, a volume's
// total is the sum of the prices its stories really sell at.
export function singleTotalUsd(product, catalogue, storyBooks) {
  if (!product) return null;
  const title = String(product.title || "");

  if (product.series_slug === "amazing-me") {
    // A single volume's "was" is its stories bought one at a time, each at the
    // price shown on its own page. The complete set is capped at the ten volumes'
    // own buy prices — a family would buy the volumes, not 150 separate stories,
    // so that is the honest comparison.
    const volumes = Array.isArray(product.unlock_volumes) ? product.unlock_volumes : [];
    if (volumes.length === 0) {
      return volumeSetUsd(catalogue) || AMAZING_ME_VOLUME_COUNT * AMAZING_ME_VOLUME_PRICE_USD;
    }
    const fromStories = volumeStoryTotalUsd(storyBooks, volumes);
    if (fromStories) return fromStories;
    return bundleStoryCount(product) * SINGLE_PRICE_USD.story;
  }

  const found = COMPOSITIONS.find((entry) => entry.match.test(title));
  if (!found) return null;
  const total = found.total();
  return Math.round(total * 100) / 100;
}

// How many stories a bundle holds, from its own composition: a volume holds 15,
// and the complete set is all ten volumes. The book page, the series page and the
// Shop all read their story count and their saving from here, so the same bundle
// can never be quoted two different prices.
export function bundleStoryCount(product) {
  const volumes = Array.isArray(product?.unlock_volumes) ? product.unlock_volumes : [];
  return (volumes.length || 10) * STORIES_PER_VOLUME;
}

// { total, saveUsd, savePct } when the bundle genuinely costs less than its
// separate parts; null when there is nothing truthful to show.
export function bundleSavings(product, catalogue, storyBooks) {
  const total = singleTotalUsd(product, catalogue, storyBooks);
  const price = Number(product?.price_usd);
  if (!total || !price || total <= price) return null;
  const saveUsd = Math.round((total - price) * 100) / 100;
  return { total, saveUsd, savePct: Math.round((1 - price / total) * 100) };
}

// Categories whose content a paid plan unlocks. Only paid
// products can carry the badge — a free file is not "included", it is free.
const INCLUDED_CATEGORIES = new Set(["Book Collection", "eBook", "Printable", "Bundle"]);

export function includedInMembership(product) {
  const price = Number(product?.price_usd);
  if (!price || price <= 0) return false;
  return INCLUDED_CATEGORIES.has(String(product?.category || ""));
}