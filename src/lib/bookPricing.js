// Book pricing. Each book's own record can carry its own prices for the two formats:
//   - Digital (read-along):  price_digital_usd / price_digital_inr
//   - Paperback (Amazon):    price_paper_usd   / price_paper_inr
// An empty field falls back to the standard price below, so a book nobody has priced
// by hand reads exactly as it always has:
//   - Digital (read-along):  $6.99  /  ₹149
//   - Paperback (Amazon):     $9.99  /  ₹399
// A visitor sees exactly one currency — rupees in India, dollars everywhere else —
// chosen from the same country of their choice the safety printables use.
// A book is free when it is marked isFree (or its legacy price is 0); free titles
// show "Free" instead of these prices. The legacy single `price` (INR) field stays
// in place for the existing checkout path.

export const BOOK_PRICES = {
  digital: { usd: 6.99, inr: 149 },
  paper: { usd: 9.99, inr: 399 },
};

// A stored price when the book has one, the standard price when the field is empty.
function priceOr(value, fallback) {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function isBookFree(book) {
  // Only a book explicitly marked free is free. The legacy `price` field no longer
  // makes a title free, so every other book reads as paid.
  return book?.isFree === true;
}

export function digitalPrice(book) {
  return {
    usd: priceOr(book?.price_digital_usd, BOOK_PRICES.digital.usd),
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

// "$6.99" — the digital (read-along) price in the visitor's currency.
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