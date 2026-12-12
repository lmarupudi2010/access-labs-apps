// Book pricing. The book's own record is the only source of a single-book price:
//   - Digital (read-along):  price  (the price every card, the library filter and
//                                    the checkout read), price_digital_inr in India
//   - Paperback (Amazon):    price_paper_usd / price_paper_inr
// The figures below are used only when a record carries no price of its own, and
// for the standard paperback line. A visitor sees exactly one currency — rupees in
// India, dollars everywhere else — chosen from the same country of their choice the
// safety printables use. A book is free when it is marked isFree; free titles show
// "Free" instead of a price.

export const BOOK_PRICES = {
  digital: { usd: 10, inr: 149 },
  paper: { usd: 9.99, inr: 399 },
};

// A stored price when the book has one, the standard price when the field is empty.
function priceOr(value, fallback) {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function isBookFree(book) {
  // Free status is explicit, independent of category or a recorded amount.
  // The three free read-along books remain free everywhere even when paid prices change: the Draw Every Animal limit is one free book from each of its three collections (books 1, 3 and 5).
  return book?.isFree === true;
}

export function digitalPrice(book) {
  return {
    // The digital price the record itself carries: price_digital_usd, with the
    // older `price` field standing in for records that predate it, so the card,
    // the library filter and the checkout can never disagree.
    usd: priceOr(book?.price_digital_usd ?? book?.price, BOOK_PRICES.digital.usd),
    inr: priceOr(book?.price_digital_inr, BOOK_PRICES.digital.inr),
  };
}

export function paperPrice(book) {
  return {
    usd: priceOr(book?.price_paper_usd, BOOK_PRICES.paper.usd),
    inr: priceOr(book?.price_paper_inr, BOOK_PRICES.paper.inr),
  };
}

export function formatUsd(n) {
  return `$${Number(n).toFixed(2)}`;
}

export function formatInr(n) {
  return `₹${Math.round(Number(n))}`;
}

// One amount in the visitor's own currency.
export function formatMoney(amounts, currency = "USD") {
  return currency === "INR" ? formatInr(amounts.inr) : formatUsd(amounts.usd);
}

// "$10.00" — the digital (read-along) price in the visitor's currency.
export function formatDigitalPrice(book, currency = "USD") {
  if (isBookFree(book)) return "Free";
  return formatMoney(digitalPrice(book), currency);
}

// "$9.99" — the paperback price in the visitor's currency.
export function formatPaperPrice(book, currency = "USD") {
  return formatMoney(paperPrice(book), currency);
}

// Which Amazon store a listing link actually points at. A link is named by the
// marketplace it opens — Amazon.in or Amazon.com — so a buyer is never sent to
// one store while being quoted the other store's price.
const MARKETPLACES = [
  { host: "amazon.in", label: "Amazon.in", currency: "INR" },
  { host: "amazon.com", label: "Amazon.com", currency: "USD" },
];

export function amazonMarketplace(url) {
  const raw = String(url || "").trim();
  if (!raw) return null;
  let host = "";
  try {
    host = new URL(raw).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
  const found = MARKETPLACES.find((m) => host === m.host || host.endsWith(`.${m.host}`));
  return found ? { ...found, host } : { host, label: "Amazon", currency: null };
}

// The price to print beside a listing link: the one in that store's own
// currency, and nothing at all for a marketplace whose currency we cannot name.
export function paperPriceForLink(book, url) {
  const market = amazonMarketplace(url);
  if (!market || !market.currency) return "";
  const amounts = paperPrice(book);
  return market.currency === "INR" ? formatInr(amounts.inr) : formatUsd(amounts.usd);
}

// ── Paperbacks, sold and shipped by Amazon ────────────────────────────────
// A paperback is bought from Amazon, so the link has to open the visitor's own
// store. The book record holds one Amazon listing; its ASIN is the same product
// in every store, so the address is rebuilt for the visitor's country (or for
// the store they picked under "Change country"). A price is printed only for a
// store whose currency this catalogue really holds — the US and India — so a
// British, Canadian or Australian buyer is never quoted a dollar or rupee figure.
export const AMAZON_STORES = {
  us: { key: "us", host: "www.amazon.com", label: "Amazon.com", priceKey: "usd" },
  in: { key: "in", host: "www.amazon.in", label: "Amazon.in", priceKey: "inr" },
  uk: { key: "uk", host: "www.amazon.co.uk", label: "Amazon.co.uk", priceKey: null },
  ca: { key: "ca", host: "www.amazon.ca", label: "Amazon.ca", priceKey: null },
  au: { key: "au", host: "www.amazon.com.au", label: "Amazon.com.au", priceKey: null },
};

export const AMAZON_STORE_KEYS = ["us", "in", "uk", "ca", "au"];

// The store a country opens: its own where we have one, Amazon.com everywhere else.
export function amazonStoreForCountry(code) {
  if (code === "IN") return "in";
  if (code === "GB") return "uk";
  if (code === "CA") return "ca";
  if (code === "AU") return "au";
  return "us";
}

// The product's Amazon ASIN, read from whichever listing the record carries.
export function asinOf(book) {
  for (const url of [book?.amazon_url, book?.kindle_url]) {
    const match = String(url || "").match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?#]|$)/i);
    if (match) return match[1].toUpperCase();
  }
  return "";
}

// The paperback listing in one store: { store, url, price }. url is empty when
// the book has no Amazon listing that can be addressed in that store.
export function amazonListing(book, storeKey = "us") {
  const store = AMAZON_STORES[storeKey] || AMAZON_STORES.us;
  const asin = asinOf(book);
  const recorded = String(book?.amazon_url || "").trim();
  let url = "";
  if (asin) {
    url = `https://${store.host}/dp/${asin}`;
  } else if (recorded) {
    const market = amazonMarketplace(recorded);
    if (market && market.host === store.host.replace(/^www\./, "")) url = recorded;
  }
  const amounts = paperPrice(book);
  const price = store.priceKey === "inr" ? formatInr(amounts.inr) : store.priceKey === "usd" ? formatUsd(amounts.usd) : "";
  return { store, url, price };
}