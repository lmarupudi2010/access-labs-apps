// One address per coloring page: /coloring/{bookId}-{pageNumber}.
// Book ids have no hyphen, so the page number is the part after the last one.

export function coloringPagePath(bookId, pageNumber) {
  return `/coloring/${bookId}-${pageNumber}`;
}

export function parseColoringPageId(pageId) {
  const match = String(pageId || "").match(/^(.*)-(\d+)$/);
  if (!match || !match[1]) return null;
  const pageNumber = Number(match[2]);
  if (!Number.isFinite(pageNumber) || pageNumber < 1) return null;
  return { bookId: match[1], pageNumber };
}
