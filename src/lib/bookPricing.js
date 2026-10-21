// Standard book pricing for the catalogue. Every paid title carries the same two
// formats at the same two prices:
//   - Digital (read-along):  $6.99  /  ₹149
//   - Paperback (Amazon):     $9.99  /  ₹399
// A visitor sees exactly one currency — rupees in India, dollars everywhere else —
// chosen from the same country of their choice the safety printables use.
// A book is free when it is marked isFree (or its legacy price is 0); free titles
// show "Free" instead of these prices. The legacy single `price` (INR) field stays
// in place for the existing checkout path, which is not in use yet.

export const BOOK_PRICES = {
  digital: { usd: 6.99, inr: 149 },
  paper: { usd: 9.99, inr: 399 },
};

export function isBookFree(book) {
  return !!book?.isFree || Number(book?.price) === 0;
}

export function digitalPrice(book) {
  return BOOK_PRICES.digital;
}

export function paperPrice(book) {
  return BOOK_PRICES.paper;
}

export function formatUsd(n) {
  return `$${Number(n).toFixed(2)}`;
}

export function formatInr(n) {
  return `₹${Math.round(Number(n))}`;
}

// One currency per visitor: ₹ in India, $ everywhere else.
export function currencyForCountry(code) {
  return code === "IN" ? "INR" : "USD";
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