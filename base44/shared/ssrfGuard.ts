// Reject URLs that point at private/loopback/link-local/cloud-metadata hosts
// before a server-side fetch. Returns true only for public http(s) URLs.
// Used to block SSRF via admin-controlled fetch targets.
const BLOCKED_HOSTS = new Set([
  '169.254.169.254', // AWS/GCP/Azure metadata
  'metadata.google.internal',
  'metadata',
]);
const IPV4_PRIVATE = /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/;
const IPV4_172_PRIVATE = /^172\.(1[6-9]|2\d|3[01])\./;

export function isSafeExternalUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  let parsed;
  try { parsed = new URL(raw); } catch { return false; }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (BLOCKED_HOSTS.has(host)) return false;
  if (host === 'localhost' || host === '::1' || host === '0.0.0.0' || host === '[::1]') return false;
  if (IPV4_PRIVATE.test(host)) return false;
  if (IPV4_172_PRIVATE.test(host)) return false;
  // IPv6 ULA (fc00::/7) and link-local (fe80::/10)
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) return false;
  return true;
}