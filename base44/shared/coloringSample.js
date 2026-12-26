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
