import { sizedImageUrl } from "@/lib/coverUrl";

// A child's photo is read here and nowhere else. The file becomes a data URL in
// memory for the page the visitor is on: nothing is uploaded, saved to an
// entity, written to localStorage or sent to a backend function.
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 1600;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("This photo couldn’t be opened in this browser. Please choose a JPG or PNG."));
    img.src = src;
  });
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("This photo couldn’t be read. Please choose it again."));
    reader.readAsDataURL(file);
  });
}

// Validated and shrunk to a sensible size for the page and the PDF.
export async function readPhotoFile(file) {
  if (!file) return null;
  const name = String(file.name || "");
  const heic = /\.(heic|heif)$/i.test(name) || /^image\/hei[cf]/i.test(String(file.type || ""));
  if (file.type && !file.type.startsWith("image/") && !heic) {
    throw new Error("Please choose a JPG, PNG or HEIC photo.");
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error("That photo is larger than 10 MB. Please choose a smaller file.");
  }
  const img = await loadImage(await readAsDataUrl(file));
  const width = img.width || 1;
  const height = img.height || 1;
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.92);
}

// A visitor's own artwork for the certificate's background. Read exactly like
// the photo: in the browser, never uploaded.
export async function readArtworkFile(file) {
  if (!file) return null;
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("Please choose a JPG, PNG or WebP image.");
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error("That image is larger than 10 MB. Please choose a smaller file.");
  }
  const img = await loadImage(await readAsDataUrl(file));
  const width = img.width || 1;
  const height = img.height || 1;
  const scale = Math.min(1, 1800 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.9);
}

// The artwork cropped to the sheet's shape for the PDF, which cannot crop an
// image itself. Cover-cropped, so nothing is stretched.
export async function sheetArtworkDataUrl(dataUrl, width = 1275, height = 1650) {
  if (!dataUrl) return null;
  const img = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const cover = Math.max(width / (img.width || 1), height / (img.height || 1));
  const w = (img.width || 1) * cover;
  const h = (img.height || 1) * cover;
  canvas.getContext("2d").drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
  return canvas.toDataURL("image/jpeg", 0.88);
}

// The photo as a circle for the PDF, which has no clipping path of its own.
export async function circularPhotoDataUrl(dataUrl, size = 1000) {
  if (!dataUrl) return null;
  const img = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  const cover = Math.max(size / (img.width || 1), size / (img.height || 1));
  const w = (img.width || 1) * cover;
  const h = (img.height || 1) * cover;
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  ctx.restore();
  return canvas.toDataURL("image/png");
}

// The book's cover as a small mark for the PDF. Read through an anonymous CORS
// image so the canvas stays untainted; a cover that will not load is left off.
export async function coverMarkDataUrl(url, width = 200) {
  const trimmed = String(url || "").trim();
  if (!trimmed) return null;
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("cover"));
      el.src = sizedImageUrl(trimmed);
    });
    const height = Math.round((width * (img.height || 1)) / (img.width || 1)) || width;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}