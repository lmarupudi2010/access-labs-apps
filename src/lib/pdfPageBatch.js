// A printable view draws ten pages, then waits. The next control asks for the
// following ten. A phone never has the rest of the book rendered.

export const PAGE_BATCH_SIZE = 10;

// How many pixels to paint a page so it stays sharp on a phone. The floor covers
// a narrow screen before layout is measured. The cap keeps ten pages from
// filling the phone's memory.
export function pageRenderPixels(cssWidth, devicePixelRatio = 2) {
  const css = Math.max(1, Number(cssWidth) || 360);
  const dpr = Math.min(3, Math.max(1, Number(devicePixelRatio) || 1));
  return Math.min(2000, Math.max(1280, Math.round(css * dpr)));
}

// One slice of a list. Page records and plain page numbers both use this.
export function listBatch(items, batchIndex, size = PAGE_BATCH_SIZE) {
  const list = Array.isArray(items) ? items : [];
  const batchCount = Math.max(1, Math.ceil(list.length / size) || 1);
  const index = list.length ? Math.min(Math.max(0, batchIndex | 0), batchCount - 1) : 0;
  const start = index * size;
  const slice = list.slice(start, start + size);
  return {
    index,
    items: slice,
    hasPrevious: index > 0,
    hasNext: start + size < list.length,
  };
}

// Pages 1–n of a PDF, ten at a time. An unknown length asks for the next ten
// numbers and does not promise a further batch until the file has been opened.
export function batchWindow(batchIndex, pageCount) {
  const total = Number(pageCount);
  const known = Number.isInteger(total) && total >= 1;
  const index = Math.max(0, batchIndex | 0);
  if (!known) {
    const start = index * PAGE_BATCH_SIZE + 1;
    const pages = Array.from({ length: PAGE_BATCH_SIZE }, (_, offset) => start + offset);
    return {
      index,
      pages,
      start,
      end: start + PAGE_BATCH_SIZE - 1,
      hasPrevious: index > 0,
      hasNext: false,
    };
  }
  const batch = listBatch(
    Array.from({ length: total }, (_, offset) => offset + 1),
    index
  );
  const pages = batch.items;
  return {
    index: batch.index,
    pages,
    start: pages[0] || 1,
    end: pages[pages.length - 1] || 1,
    hasPrevious: batch.hasPrevious,
    hasNext: batch.hasNext,
  };
}
