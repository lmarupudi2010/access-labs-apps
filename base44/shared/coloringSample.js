// Free coloring samples: the cover to look at, and three real pictures.
// Title, copyright and "this book belongs to" pages are never a sample.

const FRONT = [
  /copyright/i,
  /all rights reserved/i,
  /belongs to/i,
  /written and created/i,
  /created by/i,
  /published by/i,
  /isbn/i,
];

const plain = (value) =>
  String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function isFrontMatterPage(page, index, title = "") {
  const text = plain(page?.pageText);
  if (index === 0) return true;
  if (FRONT.some((rule) => rule.test(text))) return true;
  // The opening title page names the book. A picture page is usually wordless.
  if (index > 0 && index < 4 && /colou?ring book/i.test(text)) return true;
  const name = plain(title).toLowerCase();
  const lower = text.toLowerCase();
  if (index > 0 && index < 4 && name && (lower === name || lower.startsWith(`${name} `) || lower.startsWith(`${name}:`))) {
    return true;
  }
  return false;
}

export function activitySpreads(spreads, title = "") {
  const pages = [...(spreads || [])].sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
  return pages.filter((page, index) => page.illustrationUrl && !isFrontMatterPage(page, index, title));
}

// Pages a signed-out visitor may color: the first two picture pages only.
// Later pictures, including a middle or last page, stay closed until sign-in.
export function guestColoringSampleSpreads(spreads, title = "") {
  return activitySpreads(spreads, title).slice(0, 2);
}

export function guestColoringSamplePageNumbers(spreads, title = "") {
  return guestColoringSampleSpreads(spreads, title).map((page) => page.pageNumber);
}

// A guest sample PDF keeps the book's own page numbers, so pages 3 and 4 stay
// pages 3 and 4. It stops at the second picture and never includes a later page.
export function guestColoringPdfPageNumbers(spreads, title = "") {
  return guestColoringPdfPagesFromPictures(guestColoringSamplePageNumbers(spreads, title));
}

export function guestColoringPdfPagesFromPictures(pictures) {
  const last = pictures.length ? pictures[pictures.length - 1] : 0;
  if (!last) return [];
  return Array.from({ length: last }, (_, index) => index + 1);
}

const PRACTICE = /^\W*try (your|the) colou?rs?\b.{0,20}$/i;
const OPENING = [
  /copyright/i, /all rights reserved/i, /\bisbn\b/i, /written and created/i, /created by/i, /published by/i,
  /belongs to/i, /in this book/i, /coloring tips/i, /how each picture works/i, /get ready to (draw|color)/i,
];
const CLOSING = [
  /colou?r(ing)? tips/i, /notes? (for|to) parents/i, /parents and teachers/i, /talk time/i, /questions to share/i,
  /more (colou?ring )?books/i, /colou?ring (star|award|champion)/i, /also by/i, /about the (author|publisher)/i,
  /all rights reserved/i, /\bisbn\b/i, /certificate/i, /finished (this|the) book/i,
];

// Picture pages of a coloring PDF, read from each page's words. The cover,
// opening pages, practice pages and closing pages are not pictures.
export function picturePageNumbersFromTexts(texts, title = "") {
  const pages = Array.isArray(texts) ? texts : [];
  const pageCount = pages.length;
  const name = plain(title).toLowerCase();
  const pictures = [];
  for (let index = 0; index < pages.length; index += 1) {
    const pageNumber = index + 1;
    const words = plain(pages[index]);
    if (pageNumber === 1) continue;
    if (PRACTICE.test(words)) continue;
    if (pageNumber <= 6 && OPENING.some((rule) => rule.test(words))) continue;
    if (pageNumber <= 4 && /colou?ring book/i.test(words)) continue;
    if (pageNumber <= 4 && name && words.toLowerCase().includes(name) && /colou?ring book/i.test(words)) continue;
    if (pageNumber > pageCount - 8 && pageNumber > pageCount / 2 && CLOSING.some((rule) => rule.test(words))) continue;
    // A blank page at the end is the back cover, not a picture.
    if (!words && pageNumber === pageCount) continue;
    pictures.push(pageNumber);
  }
  return pictures;
}

// Look-inside shows the cover and three pictures: the first, one from the
// middle, and one near the end. These pages are for looking, not for coloring.
export function previewColoringPdfPagesFromPictures(pictures) {
  const list = (pictures || []).filter((n) => n >= 1);
  if (!list.length) return [];
  const picks = [list[0]];
  if (list.length > 2) picks.push(list[Math.floor(list.length / 2)]);
  if (list.length > 1) picks.push(list[list.length - 1]);
  const unique = picks.filter((n, index) => picks.indexOf(n) === index);
  return [1, ...unique];
}

// Cover plus the first picture, one from the middle, and one near the end.
export function sampleSpreads(spreads, title = "") {
  const pages = [...(spreads || [])].sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
  if (!pages.length) return [];
  const cover = pages[0];
  const pictures = activitySpreads(pages, title);
  const picks = [];
  if (pictures.length) picks.push(pictures[0]);
  if (pictures.length > 2) picks.push(pictures[Math.floor(pictures.length / 2)]);
  if (pictures.length > 1) picks.push(pictures[pictures.length - 1]);
  const unique = [];
  for (const page of picks) {
    if (page && !unique.some((row) => row.pageNumber === page.pageNumber)) unique.push(page);
  }
  while (unique.length < 3) {
    const next = pictures.find((page) => !unique.some((row) => row.pageNumber === page.pageNumber));
    if (!next) break;
    unique.push(next);
  }
  return [cover, ...unique].filter((page, index, list) => list.findIndex((row) => row.pageNumber === page.pageNumber) === index);
}

export function samplePageNumbers(totalPages, picturePages) {
  const total = Math.max(0, Math.floor(Number(totalPages) || 0));
  const pictures = (picturePages || []).filter((n) => n >= 1 && n <= total);
  if (!pictures.length) {
    const start = Math.min(total, 3);
    return [1, start, Math.min(total, Math.max(start, Math.ceil(total / 2))), total].filter(
      (n, index, list) => n >= 1 && list.indexOf(n) === index
    );
  }
  const chosen = [1, pictures[0], pictures[Math.floor(pictures.length / 2)], pictures[pictures.length - 1]];
  return chosen.filter((n, index, list) => n >= 1 && n <= total && list.indexOf(n) === index).slice(0, 4);
}
