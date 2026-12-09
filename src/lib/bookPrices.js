import { base44 } from "@/api/base44Client";
import { isBookFree } from "@/lib/bookPricing";

// How a book's price is shown, everywhere. The record's own stored fields are
// read exactly as they are and never recalculated:
//   price_digital_usd   digital (read-along) edition
//   price_paper_usd     paperback
//   price_hardcover_usd hardcover — empty means no hardcover edition
// A format whose field is empty (or zero) is hidden; a book with none of them
// says "Price coming soon" rather than "$0.00".

function amount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Older records keep the same digital price in `price`.
export function digitalPriceOf(book) {
  return amount(book?.price_digital_usd) ?? amount(book?.price);
}

export function paperbackPriceOf(book) {
  return amount(book?.price_paper_usd);
}

export function hardcoverPriceOf(book) {
  return amount(book?.price_hardcover_usd);
}

export function formatUsd(n) {
  return `$${Number(n).toFixed(2)}`;
}

// The formats this book really offers, in the order they are shown.
export function bookFormats(book) {
  const rows = [];
  const digital = digitalPriceOf(book);
  if (digital) rows.push({ key: "digital", label: "Digital", amount: digital, amazonUrl: "" });
  // A print or hardcover price is shown only beside a real store link. The
  // amount stays on the record; with nowhere to buy it, the page does not
  // quote it.
  const paper = paperbackPriceOf(book);
  const amazon = String(book?.amazon_url || "").trim();
  if (paper && amazon) {
    rows.push({
      key: "paperback",
      label: "Print",
      amount: paper,
      amazonUrl: amazon,
    });
  }
  const hard = hardcoverPriceOf(book);
  const hardcoverUrl = String(book?.hardcover_url || "").trim();
  if (hard && hardcoverUrl) {
    rows.push({
      key: "hardcover",
      label: "Hardcover",
      amount: hard,
      amazonUrl: hardcoverUrl,
    });
  }
  return rows;
}

// A bundle is a book that gathers other books (its member_book_ids).
export function isBundle(book) {
  if (book?.is_bundle === true) return true;
  return Array.isArray(book?.member_book_ids) && book.member_book_ids.length > 0;
}

// The Amazon listing to name beside the print prices: the paperback first, then
// the hardcover.
export function amazonLinkFor(book) {
  return String(book?.amazon_url || "").trim() || String(book?.hardcover_url || "").trim();
}

// What a bundle saves against buying its member books in the same format: the
// members' prices added up, minus the bundle's own price. Only a real saving is
// returned, and only for a format both the bundle and every member carry.
export function bundleSaving(bundle, members) {
  if (!isBundle(bundle) || !Array.isArray(members) || members.length === 0) return null;
  const formats = [
    { key: "paperback", label: "paperback", of: paperbackPriceOf },
    { key: "hardcover", label: "hardcover", of: hardcoverPriceOf },
    { key: "digital", label: "digital", of: digitalPriceOf },
  ];
  let best = null;
  for (const format of formats) {
    const own = format.of(bundle);
    if (!own) continue;
    const prices = members.map(format.of);
    if (prices.some((price) => !price)) continue;
    const saving = prices.reduce((sum, price) => sum + price, 0) - own;
    if (saving > 0.004 && (!best || saving > best.saving)) {
      best = { saving, format: format.key, label: format.label };
    }
  }
  return best;
}

// Member books of a bundle, fetched once per bundle and reused by every card
// that shows it.
const memberCache = new Map();

export function loadBundleMembers(bundle) {
  const ids = Array.isArray(bundle?.member_book_ids) ? bundle.member_book_ids.filter(Boolean) : [];
  if (!ids.length) return Promise.resolve([]);
  const key = ids.join(",");
  if (!memberCache.has(key)) {
    memberCache.set(
      key,
      base44.entities.Book
        .filter({ id: { $in: ids } }, { limit: ids.length })
        .then((page) => (page?.items ? page.items : page) || [])
        .catch(() => [])
    );
  }
  return memberCache.get(key);
}

export function isFreeBook(book) {
  return isBookFree(book);
}