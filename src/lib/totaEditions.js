// The Ask Tota: But WHY? series. Each book carries the author's own
// self-contained HTML editions: readAlongUrl is the Read for Me edition, and the
// book's specs text links the Read to Myself edition and the Parents and
// Teachers Guide PDF. This module reads those three addresses off the record so
// the reader and the book page never parse the specs twice.

export const TOTA_SERIES_NAME = "Ask Tota: But WHY?";
export const TOTA_SERIES_SLUG = "ask-tota-but-why";

// A book belongs to the series when its own record says so — never by title.
export function isTotaBook(book) {
  return String(book?.series || "").trim() === TOTA_SERIES_NAME;
}

export function isTotaSeries(series) {
  return String(series?.slug || "").trim() === TOTA_SERIES_SLUG;
}

// The <a href> the specs text prints right after a label, e.g.
// "<strong>Read to Myself:</strong> <a href="…">self-reading edition</a>".
function hrefAfter(specs, label) {
  const pattern = new RegExp(`${label}\\s*:?\\s*</strong>\\s*<a href="([^"]+)"`, "i");
  const match = String(specs || "").match(pattern);
  return match ? match[1] : "";
}

export function totaEditions(book) {
  const specs = String(book?.specs || "");
  const guide = specs.match(/<a href="([^"]+\.pdf)"[^>]*>\s*Parents and Teachers Guide/i);
  return {
    readForMe: String(book?.readAlongUrl || "").trim(),
    readToMyself: hrefAfter(specs, "Read to Myself"),
    guide: guide ? guide[1] : "",
  };
}

// The paperback line for a title whose Amazon listing is not live yet: the
// record says so in its own specs, so the page promises nothing that is missing.
export function paperbackComingSoon(book) {
  return /coming soon on amazon/i.test(String(book?.specs || ""));
}