// Which files a public card is allowed to link.
// A paid story PDF stays behind sign-in and a purchase check.
// A Google Drive address is never a public download link.

export function isGoogleDriveFileUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return false;
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/^www\./, "");
    return (
      host === "drive.google.com" ||
      host === "docs.google.com" ||
      host === "drive.usercontent.google.com"
    );
  } catch {
    return false;
  }
}

// A story printable is paid unless its book is explicitly free. A missing
// book, or a book whose price is still empty, is not a free file.
export function isPaidStoryBook(book) {
  return book?.isFree !== true;
}

// The address a public card may put on a download control. Drive links are
// dropped so the page cannot hand out a public Google file.
export function publicShelfFileUrl(url) {
  const raw = String(url || "").trim();
  if (!raw || isGoogleDriveFileUrl(raw)) return "";
  return raw;
}
