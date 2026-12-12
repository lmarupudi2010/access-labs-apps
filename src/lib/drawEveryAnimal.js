import { COLORING_PUBLIC_ORIGIN, coloringQrImageUrl } from "@/lib/coloringQr";
import { drawViewPath, guideDrawPath } from "@/lib/drawMatch";

export function drawViewUrl(path) {
  if (!path) return "";
  return `${COLORING_PUBLIC_ORIGIN}${path}`;
}

export function bookDrawUrl(book) {
  return drawViewUrl(drawViewPath(book));
}

export function guideDrawUrl(record) {
  return drawViewUrl(guideDrawPath(record));
}

// The code is built from the draw address at render time. Nothing is a saved image.
export function drawQrImageUrl(path, size = 280) {
  const url = drawViewUrl(path);
  if (!url) return "";
  return coloringQrImageUrl(url, size);
}
