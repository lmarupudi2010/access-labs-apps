// A cover stored on the app's own file store is written on the record as
// https://base44.app/api/apps/<app>/files/mp/public/<app>/<file>. The image
// pipeline only sizes files it can address on its media host, so those paths are
// rewritten to the canonical media address for the same file
// (media.base44.com/images/public/<app>/<file>). The Image component then asks
// for the width the container needs instead of downloading the full-size
// original. Every other URL is returned untouched.
const APP_FILE_PATH = /^\/api\/apps\/[^/]+\/files\/mp\/public\/([^/]+)\/(.+)$/;
const MEDIA_ORIGIN = "https://media.base44.com";

// A cover is drawn only when it is an http or https address. A missing value,
// a non-string, a relative path, or a script or data address is not an image
// the card can load, so the caller gets null and shows the title placeholder.
export function sizedImageUrl(url) {
  if (typeof url !== "string" || !url.trim()) return null;
  const trimmed = url.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.hostname !== "base44.app") return trimmed;
  const match = parsed.pathname.match(APP_FILE_PATH);
  if (!match) return trimmed;
  return `${MEDIA_ORIGIN}/images/public/${match[1]}/${match[2]}`;
}

// The same rewrite for a printable's PDF. The app file path answers 403 to a
// plain fetch, so a PDF reader cannot open it; the media host serves the very
// same file, which is what the page chooser and the sample pages read.
export function publicFileUrl(url) {
  if (typeof url !== "string" || !url.trim()) return url;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname !== "base44.app") return trimmed;
    const match = parsed.pathname.match(APP_FILE_PATH);
    if (!match) return trimmed;
    return `${MEDIA_ORIGIN}/files/public/${match[1]}/${match[2]}`;
  } catch {
    return trimmed;
  }
}