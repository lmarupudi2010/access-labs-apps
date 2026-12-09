import { renderColoringLineArt } from "@/lib/coloringLineArt";

// Printing uses a US Letter sheet at 300 DPI. Saving instead snapshots the live
// canvas layers at their original dimensions, without reloading or resizing art.
export const PAGE_WIDTH = 2550;
export const PAGE_HEIGHT = 3300;

// The white border kept around the picture, in print pixels (0.3 in).
const MARGIN = 90;
const PRINT_ROOT_ID = "coloring-page-print";

export const SAVED_MESSAGE = "Download started. Check your Downloads.";
export const BLOCKED_MESSAGE = "This picture could not be saved. Tap Save my picture to try again.";

const loadImage = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });

// iPhone and iPad Safari. A download link often does nothing there, so the
// share sheet (and "Save Image") is used instead.
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// The picture, centred on the sheet with a small margin around it.
function fitBox(image) {
  const maxWidth = PAGE_WIDTH - MARGIN * 2;
  const maxHeight = PAGE_HEIGHT - MARGIN * 2;
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  return {
    x: Math.round((PAGE_WIDTH - width) / 2),
    y: Math.round((PAGE_HEIGHT - height) / 2),
    width,
    height,
  };
}

// The lines come from the book's own PDF at print resolution, so the saved page
// is drawn at 300 DPI rather than being a screenshot of the screen.
async function pageArtUrl({ lineArtUrl, pdfUrl, pageNumber }) {
  if (!pdfUrl) return lineArtUrl;
  try {
    const art = await renderColoringLineArt(pdfUrl, pageNumber, PAGE_WIDTH - MARGIN * 2, 6);
    return art.url;
  } catch {
    return lineArtUrl;
  }
}

export async function composeColoringPage({ colorCanvas, lineArtUrl, pdfUrl, pageNumber }) {
  const art = await loadImage(await pageArtUrl({ lineArtUrl, pdfUrl, pageNumber }));
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  const box = fitBox(art);
  if (colorCanvas) ctx.drawImage(colorCanvas, box.x, box.y, box.width, box.height);
  // The same blend the screen uses: white paper leaves the colour as it is and
  // the dark lines print on top.
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(art, box.x, box.y, box.width, box.height);
  ctx.globalCompositeOperation = "source-over";
  return canvas;
}

// Match the screen exactly: white paper, the current paint layer, then the
// current outlines with the same multiply blend. No new PDF render or margins.
function captureColoringCanvas(colorCanvas, artCanvas) {
  if (!colorCanvas?.width || !colorCanvas.height || !artCanvas
    || artCanvas.width !== colorCanvas.width || artCanvas.height !== colorCanvas.height) {
    throw new Error("The coloring page is not ready to save.");
  }
  const canvas = document.createElement("canvas");
  canvas.width = colorCanvas.width;
  canvas.height = colorCanvas.height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(colorCanvas, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(artCanvas, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  return canvas;
}

// Print the finished sheet on its own. The app (header, nav, footer, toolbar,
// page selector, palette, cookie banner) is taken out of the print stylesheet,
// so nothing prints over the picture.
export async function printColoringPage(canvas, title = "") {
  let root = document.getElementById(PRINT_ROOT_ID);
  if (!root) {
    root = document.createElement("div");
    root.id = PRINT_ROOT_ID;
    root.className = "canvas-print-root";
    document.body.appendChild(root);
  }
  root.innerHTML = "";
  const image = new Image();
  image.alt = title;
  root.appendChild(image);
  await new Promise((resolve) => {
    image.onload = resolve;
    image.onerror = resolve;
    image.src = canvas.toDataURL("image/png");
    if (image.complete) resolve();
  });
  document.body.classList.add("canvas-printing");
  const finish = () => {
    document.body.classList.remove("canvas-printing");
    root.innerHTML = "";
    window.removeEventListener("afterprint", finish);
  };
  window.addEventListener("afterprint", finish);
  window.print();
}

// Capture and encode before the first await, keeping the actual click's user
// activation for downloads and the iOS share sheet. Never wait on a PDF or image.
export async function saveColoringPage({ colorCanvas, artCanvas }, filename) {
  const canvas = captureColoringCanvas(colorCanvas, artCanvas);
  const encoded = canvas.toDataURL("image/png").split(",")[1];
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  const blob = new Blob([bytes], { type: "image/png" });

  if (isIOS() && typeof navigator.share === "function" && navigator.canShare) {
    const file = new File([blob], filename, { type: "image/png" });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return "shared";
      } catch (error) {
        if (error?.name === "AbortError") return "cancelled";
        // A browser that refuses file sharing can still download the same PNG.
      }
    }
  }

  const link = document.createElement("a");
  if (!("download" in link)) return "blocked";
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  try {
    link.click();
    return "saved";
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}