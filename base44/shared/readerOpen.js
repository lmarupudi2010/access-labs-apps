// Whether a story reader has something a buyer can open. Empty page rows,
// a missing complete PDF, and a preview that cannot be built do not count.

function plain(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function pageOpensReader(page) {
  if (!page) return false;
  const number = Number(page.pageNumber);
  if (page.readerHtml && (!Number.isFinite(number) || number <= 0)) return true;
  if (!Number.isInteger(number) || number < 1) return false;
  return Boolean(plain(page.pageText) || String(page.illustrationUrl || "").trim());
}

export function pagesOpenReader(pages) {
  return (Array.isArray(pages) ? pages : []).some(pageOpensReader);
}

export function bookFileOpensReader(book) {
  if (!book) return false;
  const urls = [
    book.readAlongUrl,
    book.completePdfUrl,
    book.sourcePdfUrl,
    book.privateFiles && book.privateFiles.completePdf,
    book.privateFiles && book.privateFiles.readForMe,
  ];
  return urls.some((value) => /^https:\/\//i.test(String(value || "").trim()) || String(value || "").startsWith("r2:"));
}
