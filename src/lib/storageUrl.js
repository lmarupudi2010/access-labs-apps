// Validate that a stored file URL belongs to the app's storage domain before
// rendering it. Reader assets (illustrationUrl, narrationUrl) and cover images
// must resolve to one of these hosts; anything else is rejected to prevent
// rendering arbitrary external/untrusted URLs sourced from entity fields.
const ALLOWED_HOSTS = ["media.base44.com", "static.wixstatic.com"];

// extraHosts carries additional trusted hosts discovered at runtime (the app's
// own R2 CDN host, returned by the getStorageHosts function).
export function isValidStorageUrl(url, extraHosts = []) {
  if (!url || typeof url !== "string") return false;
  let host;
  try {
    host = new URL(url).host.toLowerCase();
  } catch {
    return false;
  }
  const allowed = ALLOWED_HOSTS.concat(extraHosts.filter(Boolean));
  return allowed.some((h) => host === h || host.endsWith(`.${h}`));
}