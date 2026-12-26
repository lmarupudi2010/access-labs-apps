// Where a counted coloring scan should land.
// Book.coloring_qr_url is often a stored /color/{slug}/1 address or a Canva
// share link. A scan of page N must still open page N of that coloring book
// on Access Labs, so the stored share address is not used as the destination.

const COLORING_PATH = /^\/(color|c|coloring|coloring-packs)\//;

export function coloringPageNumber(page) {
  const n = Number(page);
  if (!Number.isInteger(n) || n < 1) return 1;
  if (n > 200) return 200;
  return n;
}

export function coloringScanDestination(book, page) {
  const slug = String(book?.slug || book?.id || "").trim();
  if (!slug) return "";
  return `/color/${encodeURIComponent(slug)}/${coloringPageNumber(page)}`;
}

// Only an Access Labs coloring path may be followed after a scan. Off-site
// share links, the site root, and reader addresses are not coloring pages.
export function accessLabsColoringPath(destination) {
  const raw = String(destination || "").trim();
  if (!raw) return "";
  try {
    if (raw.startsWith("/")) {
      return COLORING_PATH.test(raw) ? raw : "";
    }
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host !== "accesslabsapps.com") return "";
    if (!COLORING_PATH.test(url.pathname)) return "";
    return `${url.pathname}${url.search}`;
  } catch {
    return "";
  }
}
