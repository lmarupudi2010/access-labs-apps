import { renderColoringLineArt } from "@/lib/coloringLineArt";

// Save and Print share one offscreen US Letter composite at 300 DPI.
// The on-screen canvas dimensions never determine the exported dimensions.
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
  const art = await renderColoringLineArt(
    pdfUrl, pageNumber, PAGE_WIDTH - MARGIN * 2, Number.POSITIVE_INFINITY
  );
  return art.url;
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
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(art, box.x, box.y, box.width, box.height);
  // Both layers use the identical fitted rectangle. Multiply preserves the
  // PDF's sharp black lines and the white sheet underneath the child's colors.
  ctx.globalCompositeOperation = "multiply";
  if (colorCanvas) ctx.drawImage(colorCanvas, box.x, box.y, box.width, box.height);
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

// Encode the same print-size composite used by Print, never the display layers.
export async function saveColoringPage(canvas, filename) {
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