import { qrImageDataUrl } from "./qrLocal.js";

// Printed coloring pages open the canvas through a short link, not the long
// canvas address. The QR image is built from that link. The canvas itself
// does not know about the code.
//
// When Book.coloring_qr_url is set, the QR still stays on Access Labs and
// opens /c/{slug}/{page} so the scan can be counted. The stored share
// address itself (often /color/{slug}/1 or a Canva link) is not printed.

export const COLORING_PUBLIC_ORIGIN = "https://accesslabsapps.com";

export function preferredColoringQrUrl(book) {
  return String(book?.coloring_qr_url || "").trim();
}

export function coloringShortPath(book, pageNumber) {
  const key = book?.slug || book?.id || "";
  return `/color/${encodeURIComponent(key)}/${pageNumber}`;
}

// When a book has its own share address, the QR opens this site first so the
// scan can be counted, and this address then forwards the visitor on. The
// count therefore covers every QR printed from now on.
export function coloringScanPath(book, pageNumber) {
  const key = book?.slug || book?.id || "";
  return `/c/${encodeURIComponent(key)}/${pageNumber}`;
}

export function coloringShortUrl(book, pageNumber) {
  const preferred = preferredColoringQrUrl(book);
  if (preferred) return `${COLORING_PUBLIC_ORIGIN}${coloringScanPath(book, pageNumber)}`;
  return `${COLORING_PUBLIC_ORIGIN}${coloringShortPath(book, pageNumber)}`;
}

// The on-screen pack pages are not catalogue books, so /color/{slug} cannot
// open them. This is the address that loads the pack canvas.
export function coloringPackPageUrl(slug, pageNumber) {
  return `https://accesslabsapps.com/coloring-packs/${encodeURIComponent(slug)}/${pageNumber}`;
}

// The words printed beside a pack QR: "My First Colors Page 1".
export function coloringPackPrintLabel(book, pageNumber) {
  const name = String(book?.title || "").replace(/\s+Coloring Book$/i, "").trim() || "Coloring";
  return `${name} Page ${pageNumber}`;
}

export function coloringQrImageUrl(targetUrl, size = 280) {
  return qrImageDataUrl(targetUrl, size);
}