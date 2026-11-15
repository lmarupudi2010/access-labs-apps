// One place for the shop's money arithmetic, so a "save" label can only ever
// quote a figure derived from prices that really exist in the catalogue.
//
// singleTotalUsd() answers one question: what would the same content cost if
// bought as separate items? Nothing is estimated — a bundle whose components
// cannot be priced from the catalogue returns null, and its card then shows no
// saving claim at all.

export const SINGLE_PRICE_USD = {
  story: 6.99, // a single story, eBook + read-along (the standard single price)
  ebook: 4.99, // the four Growing Good Kids eBoards are sold at 4.99
  pack: 3.99, // one printable activity pack
  coloringPack: 4.99, // one ten-page printable coloring pack
};

// A volume of the Amazing Me series holds 15 stories.
export const STORIES_PER_VOLUME = 15;

// The series is ten volumes, and each volume is sold on its own for 19.99 —
// so the whole set's "was" is those ten volumes, 199.90, never 150 stories.
export const AMAZING_ME_VOLUME_COUNT = 10;
export const AMAZING_ME_VOLUME_PRICE_USD = 19.99;

// The few bundles whose components are fixed and known. Keyed on the product's
// real composition, never on a guess.
const COMPOSITIONS = [
  { match: /all 8 printable coloring packs/i, parts: [8, SINGLE_PRICE_USD.coloringPack] },
  { match: /growing good kids: complete collection/i, parts: [4, SINGLE_PRICE_USD.ebook], extra: [4, SINGLE_PRICE_USD.pack] },
  { match: /growing good kids: printable bundle/i, parts: [4, SINGLE_PRICE_USD.pack] },
  { match: /family essentials bundle/i, parts: [5.99, 9.99, 5.99] },
  { match: /everything bundle/i, parts: [14.99, 19.99] },
];

function sumParts(parts) {
  return parts.reduce((total, value) => total + Number(value || 0), 0);
}

// What the contents cost as separate items, or null when that cannot be proven.
export function singleTotalUsd(product) {
  if (!product) return null;
  const title = String(product.title || "");

  if (product.series_slug === "amazing-me") {
    // A single volume's "was" is its stories bought one at a time. The complete
    // set is capped at the ten volumes' own buy prices — a family would buy the
    // volumes, not 150 separate stories, so that is the honest comparison.
    const volumes = Array.isArray(product.unlock_volumes) ? product.unlock_volumes : [];
    if (volumes.length === 0) {
      return AMAZING_ME_VOLUME_COUNT * AMAZING_ME_VOLUME_PRICE_USD;
    }
    return bundleStoryCount(product) * SINGLE_PRICE_USD.story;
  }

  const found = COMPOSITIONS.find((entry) => entry.match.test(title));
  if (!found) return null;
  const parts = found.extra ? [...found.parts, ...found.extra] : [...found.parts];
  // A single [count, unitPrice] pair means count × unitPrice, not count + price.
  if (parts.length === 2 && Number.isInteger(parts[0]) && parts[0] <= 10) {
    return parts[0] * parts[1];
  }
  return sumParts(parts);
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
export function bundleSavings(product) {
  const total = singleTotalUsd(product);
  const price = Number(product?.price_usd);
  if (!total || !price || total <= price) return null;
  const saveUsd = Math.round((total - price) * 100) / 100;
  return { total, saveUsd, savePct: Math.round((1 - price / total) * 100) };
}

// Categories whose content the Access Labs Family membership unlocks. Only paid
// products can carry the badge — a free file is not "included", it is free.
const INCLUDED_CATEGORIES = new Set(["Book Collection", "eBook", "Printable", "Bundle"]);

export function includedInMembership(product) {
  const price = Number(product?.price_usd);
  if (!price || price <= 0) return false;
  return INCLUDED_CATEGORIES.has(String(product?.category || ""));
}