import * as pdfjsLib from "pdfjs-dist";
import { coloringQrImageUrl } from "@/lib/coloringQr";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// Printing a coloring book sends its pages straight to the printer. The pages
// are rendered into a print-only sheet and the browser's print dialog opens on
// that sheet, so a grown-up prints the colouring pages themselves instead of
// landing in a PDF viewer and hunting for its print button.
const ROOT_ID = "coloring-print-root";

// The cover, title, copyright, "this book belongs to" and how-to pages that
// open a coloring book. Nobody wants those on paper, so printing starts after
// them, at the first page to colour or draw on.
const FRONT_MATTER = [
  /copyright/i,
  /all rights reserved/i,
  /written and created/i,
  /created by/i,
  /published by/i,
  /isbn/i,
  /belongs to/i,
  /in this book/i,
  /what is in this book/i,
  /coloring tips/i,
  /how each picture works/i,
  /get ready to draw/i,
];

const plain = (value) =>
  String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// The page number of the first page to print: the first page that is neither
// the cover nor one of the pages listed above.
export function firstActivityPage(pages) {
  const sorted = [...(pages || [])].sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
  if (!sorted.length) return 1;
  for (let i = 0; i < sorted.length; i++) {
    const text = plain(sorted[i].pageText);
    // The first page is the cover when it carries words, or when it is a page of
    // artwork followed by a page of words (a cover printed with no text on it). A
    // book that opens straight onto its pictures keeps page one.
    const isCover =
      i === 0 && (text.length > 0 || plain(sorted[1]?.pageText).length > 0);
    if (isCover || FRONT_MATTER.some((re) => re.test(text))) continue;
    return sorted[i].pageNumber;
  }
  return sorted[0].pageNumber;
}

// The pages that close a coloring book: tips, the note for grown-ups, the talk
// about it page, the award and the list of other books. They are never a sample.
const BACK_MATTER = [
  /coloring tips/i,
  /colouring tips/i,
  /color tips/i,
  /note for parents/i,
  /notes for parents/i,
  /note to parents/i,
  /parents and teachers/i,
  /for parents and teachers/i,
  /talk time/i,
  /questions to share/i,
  /more books/i,
  /more coloring books/i,
  /more colouring books/i,
  /coloring star/i,
  /colouring star/i,
  /also by/i,
  /about the author/i,
  /about the publisher/i,
  /all rights reserved/i,
  /isbn/i,
  /award/i,
  /certificate/i,
  /great job/i,
  /finished this book/i,
  /finished the book/i,
  /coloring award/i,
  /colouring award/i,
];

// A practice page carries nothing but its own prompt, so it would look blank in a
// thumbnail. Coloring books put one after most pictures.
const PRACTICE_ONLY = /^try your colou?rs here\.?$/i;

async function readPageText(pdf, pageNumber) {
  const page = await pdf.getPage(pageNumber);
  const content = await page.getTextContent();
  const text = (content.items || [])
    .map((item) => (typeof item.str === "string" ? item.str : ""))
    .join(" ");
  page.cleanup();
  return text.replace(/\s+/g, " ").trim();
}

// The last page to colour: the book read from its end, skipping the closing pages
// and any trailing practice page.
export async function detectEndPage(pdf) {
  const floor = Math.max(1, pdf.numPages - 10);
  for (let n = pdf.numPages; n >= floor; n -= 1) {
    const text = await readPageText(pdf, n);
    // A blank page (the back cover) carries no words at all.
    if (!text) continue;
    if (!BACK_MATTER.some((re) => re.test(text)) && !PRACTICE_ONLY.test(text)) return n;
  }
  return pdf.numPages;
}

// The last page that carries anything: a coloring book closes with its back cover,
// a blank page, which is never listed as a page to colour.
export async function detectLastPage(pdf, start = 1) {
  for (let n = pdf.numPages; n > start; n -= 1) {
    if (await readPageText(pdf, n)) return n;
  }
  return pdf.numPages;
}

// Three picture pages spread across the book: the first page to colour, one about
// half way through and the last one. Front matter, practice pages and back matter
// are never chosen, so every sample shows a real picture and none repeats.
export async function pickSamplePages(pdf, count = 3, { title = "" } = {}) {
  const end = Math.max(1, await detectEndPage(pdf));
  const name = plain(title).toLowerCase();
  const nameWords = name.split(/[^a-z0-9']+/).filter(Boolean);
  // The title page and the credit pages repeat the book's own name: they open the
  // book, they are not pictures, so the first sample starts after them.
  const opensTheBook = (raw) => {
    const text = plain(raw).toLowerCase();
    if (FRONT_MATTER.some((re) => re.test(text))) return true;
    // A title page can lose its first letter in the PDF text. The words
    // "coloring book" still mark it as the title, not a picture.
    if (/colou?ring book/i.test(text)) return true;
    if (!name) return false;
    // A short title such as "Owl" still names its own title page. Match the
    // whole title, not a short word hiding inside a longer picture caption.
    if (text === name || text.startsWith(`${name} `) || text.startsWith(`${name}:`)) return true;
    if (name.length >= 4 && text.includes(name)) return true;
    // The same title followed by its own blurb ("DINOSAURS Lined Style Coloring
    // Book 12 detailed dinosaur scenes to color"): still the title page.
    if (nameWords.length > 1 && text.startsWith(nameWords.slice(0, 2).join(" "))) return true;
    return false;
  };
  let start = await detectStartPage(pdf);
  // A short sample can end on the title page. Keep walking past front matter
  // even when that page is also the last page the sample still holds.
  for (let guard = 0; guard < 8 && start <= pdf.numPages; guard += 1) {
    if (!opensTheBook(await readPageText(pdf, start))) break;
    start += 1;
  }
  // A practice page can open the pictures: the first sample starts on a picture.
  for (let guard = 0; guard < 4 && start <= pdf.numPages; guard += 1) {
    if (!PRACTICE_ONLY.test(await readPageText(pdf, start))) break;
    start += 1;
  }
  if (start > end || start > pdf.numPages || opensTheBook(await readPageText(pdf, start))) return [];
  const span = end - start;
  const fractions = [0, 0.5, 1];
  const chosen = [];
  for (let i = 0; i < count; i += 1) {
    const fraction = fractions[i] ?? 0.5;
    let n = Math.min(end, start + Math.round(span * fraction));
    // A practice page sits beside the picture it follows: step back to the picture.
    for (let step = 0; step < 4 && n > start && PRACTICE_ONLY.test(await readPageText(pdf, n)); step += 1) {
      n -= 1;
    }
    if (n >= start && !chosen.includes(n)) chosen.push(n);
  }
  for (let n = start; chosen.length < count && n <= end; n += 1) {
    if (chosen.includes(n)) continue;
    const text = await readPageText(pdf, n);
    if (opensTheBook(text) || PRACTICE_ONLY.test(text) || FRONT_MATTER.some((re) => re.test(text))) continue;
    chosen.push(n);
  }
  return chosen.slice(0, count);
}

// The same rule read straight from the PDF's own text, for a printable PDF that
// is not tied to a book record (a coloring pack in the catalogue, say).
export async function detectStartPage(pdf) {
  const pages = [];
  try {
    const limit = Math.min(pdf.numPages, 8);
    for (let i = 1; i <= limit; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = (content.items || [])
        .map((item) => (typeof item.str === "string" ? item.str : ""))
        .join(" ");
      pages.push({ pageNumber: i, pageText: text });
      page.cleanup();
    }
  } catch {
    return 1;
  }
  return firstActivityPage(pages);
}

function printSheet() {
  let root = document.getElementById(ROOT_ID);
  if (!root) {
    root = document.createElement("div");
    root.id = ROOT_ID;
    root.className = "print-sheet";
    document.body.appendChild(root);
  }
  root.innerHTML = "";
  return root;
}

// The QR is a remote image. The print dialog waits until it has loaded, or
// failed, so the sheet is not opened while that picture is still missing.
function whenImageSettled(img) {
  if (img.complete) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      img.removeEventListener("load", done);
      img.removeEventListener("error", done);
      resolve();
    };
    const timer = setTimeout(done, 8000);
    img.addEventListener("load", done);
    img.addEventListener("error", done);
  });
}

async function waitForSheetImages(root) {
  await Promise.all([...root.querySelectorAll("img")].map(whenImageSettled));
}

function sendToPrinter(root) {
  document.body.classList.add("coloring-printing");
  const finish = () => {
    document.body.classList.remove("coloring-printing");
    root.innerHTML = "";
    window.removeEventListener("afterprint", finish);
  };
  window.addEventListener("afterprint", finish);
  window.print();
}

function clearSheet(root) {
  root.innerHTML = "";
  document.body.classList.remove("coloring-printing");
}

// Print the printable PDF, one page per sheet. `pages` prints exactly the page
// numbers chosen (in that order). `allPages` prints 1 through n, which a
// parents-and-teachers guide needs so the opening pages are not skipped. With
// neither, the front matter is skipped and every colouring page after it is
// printed.
export async function printPdfPages(url, { pages, startPage, allPages, onProgress, qrForPage, printWidth } = {}) {
  if (!url) throw new Error("No printable PDF for this book.");
  const root = printSheet();
  try {
    const pdf = await pdfjsLib.getDocument({ url }).promise;
    const total = pdf.numPages;
    let list;
    if (Array.isArray(pages) && pages.length) {
      list = pages.filter((n) => Number.isInteger(n) && n >= 1 && n <= total);
      if (!list.length) throw new Error("No pages chosen to print.");
    } else if (allPages) {
      list = [];
      for (let n = 1; n <= total; n += 1) list.push(n);
    } else {
      const start = startPage || (await detectStartPage(pdf));
      const first = Math.min(Math.max(1, start), total);
      list = [];
      for (let n = first; n <= total; n++) list.push(n);
    }
    const count = list.length;

    for (let index = 0; index < count; index++) {
      const i = list[index];
      onProgress?.(index + 1, count);
      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      // A book with a print width of its own is painted to that width: the usual
      // scale cap would stop it short of the paper's detail. Everything else
      // keeps the default of about 144 dpi across a US Letter page.
      const wide = Number(printWidth) > 0;
      const scale = wide ? Math.min(6, Number(printWidth) / base.width) : Math.min(2.6, 1224 / base.width);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport }).promise;

      const img = document.createElement("img");
      img.className = "page";
      img.src = canvas.toDataURL("image/jpeg", 0.9);
      img.alt = `Coloring page ${i}`;
      const sheet = document.createElement("div");
      sheet.className = "coloring-print-page";
      sheet.appendChild(img);
      if (qrForPage) {
        const qr = document.createElement("img");
        qr.className = "qr";
        qr.alt = "";
        qr.src = coloringQrImageUrl(qrForPage(i), 180);
        sheet.appendChild(qr);
      }
      root.appendChild(sheet);

      // Release this page's bitmap before the next one is drawn.
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }

    await waitForSheetImages(root);
    sendToPrinter(root);
  } catch (error) {
    clearSheet(root);
    throw error;
  }
}

// Print pack pictures that are not a catalogue PDF. Each sheet is the picture,
// the QR that opens that picture, and the label printed beside the code.
export async function printPackSheets(sheets, { onProgress } = {}) {
  const list = (sheets || []).filter((sheet) => sheet?.imageUrl);
  if (!list.length) throw new Error("No printable pages for this book.");
  const root = printSheet();
  try {
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      onProgress?.(i + 1, list.length);
      const img = document.createElement("img");
      img.className = "page";
      img.alt = item.label || `Coloring page ${i + 1}`;
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = item.imageUrl;
      });
      const sheet = document.createElement("div");
      sheet.className = "coloring-print-page";
      sheet.appendChild(img);
      if (item.qrUrl) {
        const qr = document.createElement("img");
        qr.className = "qr";
        qr.alt = "";
        qr.src = coloringQrImageUrl(item.qrUrl, 180);
        sheet.appendChild(qr);
      }
      if (item.label) {
        const caption = document.createElement("p");
        caption.className = "qr-label";
        caption.textContent = item.label;
        sheet.appendChild(caption);
      }
      root.appendChild(sheet);
    }
    await waitForSheetImages(root);
    sendToPrinter(root);
  } catch (error) {
    clearSheet(root);
    throw error;
  }
}

// Print the book's own page pictures — used for a title that has no printable
// PDF yet, so its pages can still be printed.
export async function printPageImages(urls, { onProgress } = {}) {
  const list = (urls || []).filter(Boolean);
  if (!list.length) throw new Error("No printable pages for this book.");
  const root = printSheet();
  try {
    for (let i = 0; i < list.length; i++) {
      onProgress?.(i + 1, list.length);
      const img = document.createElement("img");
      img.alt = `Coloring page ${i + 1}`;
      // Wait for the picture so the sheet is never printed half empty.
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = list[i];
      });
      root.appendChild(img);
    }
    sendToPrinter(root);
  } catch (error) {
    clearSheet(root);
    throw error;
  }
}