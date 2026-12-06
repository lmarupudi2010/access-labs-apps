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

export function coloringQrImageUrl(targetUrl, size = 280) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&ecc=M&data=${encodeURIComponent(
    targetUrl
  )}`;
}
