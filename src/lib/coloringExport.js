import { renderColoringLineArt } from "@/lib/coloringLineArt";

// A saved page is a US Letter sheet at 300 DPI, so a printed copy of a phone
// drawing is still sharp. The child's colour is laid under the book's own lines,
// on white, and the finished sheet is what gets printed or saved.
export const PAGE_WIDTH = 2550;
export const PAGE_HEIGHT = 3300;

// The white border kept around the picture, in print pixels (0.3 in).
const MARGIN = 90;
const PRINT_ROOT_ID = "coloring-page-print";

export const SAVED_MESSAGE = "Saved. Look in your Downloads or Photos.";
export const BLOCKED_MESSAGE = "Your browser blocked the download. Tap Save my picture again.";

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

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("png"))), "image/png");
  });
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

// "saved" | "blocked" | "cancelled"
export async function saveColoringPage(canvas, filename) {
  const blob = await canvasToBlob(canvas);
  const file = new File([blob], filename, { type: "image/png" });

  if (isIOS() && navigator.canShare) {
    let canShare = false;
    try {
      canShare = navigator.canShare({ files: [file] });
    } catch {
      canShare = false;
    }
    if (canShare) {
      try {
        await navigator.share({ files: [file], title: filename });
        return "saved";
      } catch (error) {
        if (error?.name === "AbortError") return "cancelled";
      }
    }
  }

  if (!("download" in document.createElement("a"))) return "blocked";
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return "saved";
  } catch {
    return "blocked";
  }
}