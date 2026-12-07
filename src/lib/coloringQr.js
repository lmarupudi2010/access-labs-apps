// Printed coloring pages open the canvas through a short link, not the long
// canvas address. The QR image is built from that link. The canvas itself
// does not know about the code.

export const COLORING_PUBLIC_ORIGIN = "https://www.accesslabsapps.com";

export function coloringShortPath(book, pageNumber) {
  const key = book?.slug || book?.id || "";
  return `/color/${encodeURIComponent(key)}/${pageNumber}`;
}

export function coloringShortUrl(book, pageNumber) {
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
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&ecc=M&data=${encodeURIComponent(
    targetUrl
  )}`;
}
