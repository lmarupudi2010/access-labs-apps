// The shop's four shelves. Every published product lands on exactly one, so a
// buyer reads the catalogue as four kinds of thing rather than one long grid,
// and a new record files itself the moment it is published.
import { formatUsd } from "@/lib/bookPricing";
import { SINGLE_PRICE_USD, storyPriceRange } from "@/lib/shopPricing";

// The "single books" line quotes what single stories really sell at: the lowest
// price in the catalogue ("from $4.99") when they differ, the one price when they
// do not. The fixed figure is only used when the catalogue is not at hand.
function singlesBlurb(books) {
  const range = storyPriceRange(books);
  const amount = !range
    ? formatUsd(SINGLE_PRICE_USD.story)
    : range.min === range.max
    ? formatUsd(range.min)
    : `from ${formatUsd(range.min)}`;
  return `One story at a time — eBook and read-along editions ${amount}.`;
}

const BOOK_SINGLES = new Set(["eBook"]);
const SERIES_BUNDLES = new Set(["Book Collection"]);
const PRINTABLES = new Set(["Printable", "Bundle"]);

export const SHOP_GROUPS = [
  {
    key: "singles",
    title: "Single books",
    // Filled in by groupShop from the prices the stories actually carry, so the
    // line can never drift from the cards.
    blurb: singlesBlurb(),
    cta: { label: "Browse every story", to: "/books" },
  },
  {
    key: "series",
    title: "Series bundles",
    blurb: "A whole series in one purchase, for less than the stories bought one by one.",
    cta: { label: "See the series", to: "/series" },
  },
  {
    key: "printables",
    title: "Printable packs",
    blurb: "Fillable family sheets and activity packs you print at home, as often as you like.",
    cta: { label: "All printables", to: "/paid-printables" },
  },
  {
    key: "apps",
    title: "Family apps",
    blurb: "Apps we are building for the household — each one a separate monthly subscription.",
    cta: { label: "All apps", to: "/apps" },
  },
];

function groupKeyFor(product) {
  const category = String(product?.category || "");
  if (BOOK_SINGLES.has(category)) return "singles";
  if (SERIES_BUNDLES.has(category)) return "series";
  // Everything else that is a file — a printable pack, a coloring book, a sheet
  // with no category typed in — belongs on the printables shelf, so no free
  // download ever falls off the shop.
  return "printables";
}

// Returns the groups that actually hold something, each with its items already
// ordered: paid before free, then by the catalogue's own sortOrder.
export function groupShop({ products = [], apps = [], books = [] } = {}) {
  const buckets = { singles: [], series: [], printables: [], apps: [] };

  for (const product of products) {
    const key = groupKeyFor(product);
    if (key) buckets[key].push(product);
  }

  const order = (a, b) => {
    const paid = (Number(b.price_usd) > 0 ? 1 : 0) - (Number(a.price_usd) > 0 ? 1 : 0);
    if (paid !== 0) return paid;
    return (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0);
  };
  Object.values(buckets).forEach((list) => list.sort(order));

  return SHOP_GROUPS.map((group) => ({
    ...group,
    blurb: group.key === "singles" ? singlesBlurb(books) : group.blurb,
    items: group.key === "apps" ? apps : buckets[group.key],
    kind: group.key === "apps" ? "app" : "product",
  })).filter((group) => group.items.length > 0);
}