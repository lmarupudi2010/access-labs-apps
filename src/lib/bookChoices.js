// The address printed as the master QR on a story's back cover: /choices/{slug}.
// The page lists Read for Me, Read Myself, Kindle, and Coloring. The four
// individual codes use the same targets.

import { COLORING_PUBLIC_ORIGIN, coloringShortUrl } from "@/lib/coloringQr";
import { readSlug, READ_SHORT_ORIGIN } from "@/lib/readSlug";

export function bookChoicesPath(book, coloringPage) {
  const slug = readSlug(book?.slug || book?.title);
  if (!slug) return "";
  const page = Number(coloringPage);
  const query = Number.isInteger(page) && page >= 1 ? `?coloring=${page}` : "";
  return `/choices/${slug}${query}`;
}

export function bookChoicesUrl(book, coloringPage) {
  const path = bookChoicesPath(book, coloringPage);
  return path ? `${COLORING_PUBLIC_ORIGIN}${path}` : "";
}

// Audio door already printed inside the books: /listen/{slug}.
export function readForMeUrl(book) {
  const slug = readSlug(book?.slug || book?.title);
  return slug ? `${READ_SHORT_ORIGIN}/listen/${slug}` : "";
}

export function asinOf(book) {
  for (const url of [book?.kindle_url, book?.amazon_url]) {
    const match = String(url || "").match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?#]|$)/i);
    if (match) return match[1].toUpperCase();
  }
  return "";
}

// Prefer the Kindle listing. A paperback ASIN is used only when no Kindle URL
// is stored. An empty url means the book has no Amazon ASIN at all.
export function kindleChoiceUrl(book) {
  const asin = asinOf(book);
  const kindle = String(book?.kindle_url || "").trim();
  if (kindle) return { asin, url: kindle, source: "kindle_url" };
  if (asin) return { asin, url: `https://www.amazon.com/dp/${asin}`, source: "paperback_asin" };
  return { asin: "", url: "", source: "missing" };
}

// A stored Read to Myself file wins, then the book's published PDF, then the
// on-site reader opened on the silent edition.
export function readMyselfChoiceUrl(book, pdfUrl) {
  const direct = String(book?.readToMyselfUrl || book?.read_to_myself_url || "").trim();
  if (direct) return { url: direct, source: "readToMyselfUrl" };
  const pdf = String(pdfUrl || "").trim();
  if (pdf) return { url: pdf, source: "printable" };
  if (book?.id) {
    return {
      url: `${COLORING_PUBLIC_ORIGIN}/read-along/${book.id}?edition=myself`,
      source: "reader",
    };
  }
  return { url: "", source: "missing" };
}

export function coloringChoiceUrl(book, pageNumber) {
  const page = Number(pageNumber);
  if (!Number.isInteger(page) || page < 1) return "";
  return coloringShortUrl(book, page);
}
