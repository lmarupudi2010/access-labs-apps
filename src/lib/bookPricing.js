// Standard book pricing for the catalogue. Every paid title carries the same
// two formats at the same two prices:
//   - Digital (read-along):  $6.99  /  ₹50
//   - Paperback (Amazon):     $9.99  /  ₹200
// A book is free when it is marked isFree (or its legacy price is 0); free
// titles show "Free" instead of these prices. The legacy single `price` (INR)
// field stays in place for the existing checkout path, which is not in use yet.

export const BOOK_PRICES = {
  digital: { usd: 6.99, inr: 50 },
  paper: { usd: 9.99, inr: 200 },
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

// "Digital $6.99 · ₹50" — used on read-along buy buttons (the read-along
// purchase is the digital format).
export function formatDigitalPrice(book) {
  if (isBookFree(book)) return "Free";
  const d = digitalPrice(book);
  return `${formatUsd(d.usd)} · ${formatInr(d.inr)}`;
}

// "Paperback $9.99 · ₹200" — used on the Amazon paperback link.
export function formatPaperPrice(book) {
  const p = paperPrice(book);
  return `${formatUsd(p.usd)} · ${formatInr(p.inr)}`;
}