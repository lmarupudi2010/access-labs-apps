// Coloring books are PDF-only and coloring-purpose only. The story read-along
// switch never decides whether a coloring book opens, downloads, or sells.
// Membership, purchase, and entitlement still do.

const KEY = (value) => String(value || "").trim().toLowerCase().replace(/[^a-z]/g, "");

export function isColoringAccessBook(book) {
  if (!book) return false;
  if (KEY(book.bookType) === "coloringbook") return true;
  return String(book.category || "").trim().toLowerCase() === "coloring book";
}

// True when the story-reader switch should refuse this book. Coloring books
// skip it on every download and access path. Story books still honour it
// unless the caller asked about files rather than the online reader.
export function readAlongGateApplies(book, options = {}) {
  if (isColoringAccessBook(book)) return false;
  if (options && options.forFiles === true) return false;
  return book?.readAlongEnabled === false;
}

// A coloring book is sold as its PDF. Story-reader flags do not apply.
export function coloringBookOpens(book) {
  if (!isColoringAccessBook(book)) return false;
  if (book.isPublished === false) return false;
  if (book.coming_soon === true) return false;
  return true;
}

// Paid-file answers for a coloring book carry the complete PDF only.
export function coloringPdfOnlyFiles(files) {
  return {
    completePdf: String(files?.completePdf || "").trim(),
    readForMe: "",
    readToMyself: "",
    readToMyselfPdf: "",
  };
}

export function coloringPdfOnlyAvailable(available) {
  return {
    completePdf: available?.completePdf === true,
    readForMe: false,
    readToMyself: false,
    readToMyselfPdf: false,
  };
}
