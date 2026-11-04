// Two curated collections on the Shop page, drawn from the live catalogue: a
// seasonal story or a safety sheet joins its collection the moment it is
// published, so nothing here is a hand-kept list that can drift.
//
// A title is matched on the words it actually carries, never on a loose
// substring, so "helper" does not read as "help" and an ordinary farm story
// stays out of the safety collection.

const HOLIDAY_WORDS =
  /\b(holiday|holidays|christmas|hanukkah|diwali|eid|easter|halloween|thanksgiving|valentine|festive|festival|celebration|birthday|party|lantern|lanterns|snow|snowflake|winter|gingerbread|pumpkin|new year)\b/i;

const SAFETY_WORDS =
  /\b(safe|safety|emergency|stranger|strangers|first aid|just in case|just-in-case|who to ask|watch out|careful|protect|danger|dangerous|helmet|road safety|fire safety|water safety|bike safety)\b/i;

// A story and its own eBook edition would otherwise sit in the same shelf twice:
// compare titles without the subtitle or the edition notes in brackets.
function baseTitle(title) {
  return String(title || "")
    .toLowerCase()
    .split(":")[0]
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// How strongly a record belongs to a collection: 1 for a matching title, plus 1
// for a book formally tagged with the theme.
function titleScore(title, pattern) {
  return pattern.test(String(title || "")) ? 1 : 0;
}

export const SHOP_COLLECTIONS = [
  {
    key: "holiday",
    title: "Holiday Favorites",
    blurb:
      "Stories and coloring packs to bring out for birthdays, festivals and cosy winter afternoons.",
    bookScore: (book) => titleScore(book?.title, HOLIDAY_WORDS),
    productScore: (product) => titleScore(product?.title, HOLIDAY_WORDS),
  },
  {
    key: "safety",
    title: "Safety Essentials",
    blurb:
      "The books and fillable sheets that start the conversation about staying safe, and keep the important numbers in one place.",
    bookScore: (book) =>
      titleScore(book?.title, SAFETY_WORDS) +
      ((book?.theme_tags || []).includes("safety") ? 1 : 0),
    productScore: (product) => titleScore(product?.title, SAFETY_WORDS),
  },
];

// Each collection as { key, title, blurb, items }, where an item is a published
// book or a published digital product, most relevant first. A collection with
// nothing relevant in the catalogue is left out entirely rather than shown empty.
export function buildShopCollections({ books = [], products = [] } = {}) {
  return SHOP_COLLECTIONS.map((collection) => {
    const scored = [
      ...products.map((product) => ({
        kind: "product",
        product,
        score: collection.productScore(product),
      })),
      ...books.map((book) => ({ kind: "book", book, score: collection.bookScore(book) })),
    ];

    const seen = new Set();
    const items = scored
      .filter((entry) => entry.score > 0)
      // Downloads first, then stories, so the shelf reads shop-able before browsable.
      .sort((a, b) => b.score - a.score || (a.kind === b.kind ? 0 : a.kind === "product" ? -1 : 1))
      .filter((entry) => {
        const key = baseTitle((entry.product || entry.book || {}).title);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map(({ score, ...entry }) => entry);

    return { ...collection, items };
  }).filter((collection) => collection.items.length > 0);
}