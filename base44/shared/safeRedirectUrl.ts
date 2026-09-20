// Resolve a caller-supplied Stripe success/cancel URL to a same-origin
// absolute URL. Accepts only same-origin absolute URLs (matching `origin`) or
// relative paths (e.g. "/Browse?subscribed=1"). Anything else — including
// external domains, protocol-relative URLs, and backslash tricks — falls back
// to the provided safe default. This prevents open-redirect abuse of the
// post-payment redirect passed to Stripe Checkout.
export function safeCheckoutUrl(raw, fallback, origin) {
  if (!raw || typeof raw !== 'string') return fallback;
  if (raw.includes('\\')) return fallback;
  try {
    const url = new URL(raw, origin);
    if (url.origin !== origin) return fallback;
    return url.href;
  } catch {
    return fallback;
  }
}