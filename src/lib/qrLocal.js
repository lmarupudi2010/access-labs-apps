import qrcode from "qrcode-generator";

// QR pictures are drawn on this site, so a code still shows when an outside
// image host is down. The result is a GIF data URL the page can put in img.src.
export function qrImageDataUrl(text, size = 280) {
  const value = String(text || "").trim();
  if (!value) return "";
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const cells = qr.getModuleCount();
  const margin = 2;
  const cell = Math.max(2, Math.floor(size / (cells + margin * 2)));
  return qr.createDataURL(cell, margin * cell);
}
