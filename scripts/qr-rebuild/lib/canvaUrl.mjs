/**
 * Accept only durable Canva share destinations for printed coloring QRs.
 * Reject edit-only, template, and site-native coloring/read links.
 */

const CANVA_HOST = /^(?:www\.)?canva\.com$/i;

export function normalizeCanvaShareUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return { ok: false, reason: "empty URL" };

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, reason: "not a valid URL" };
  }

  if (url.protocol !== "https:") {
    return { ok: false, reason: "must be https" };
  }
  if (!CANVA_HOST.test(url.hostname)) {
    return { ok: false, reason: "host must be canva.com" };
  }

  const path = url.pathname.replace(/\/+$/, "");
  const lower = path.toLowerCase();

  if (lower.includes("/edit")) {
    return { ok: false, reason: "edit-only Canva links are not share destinations" };
  }
  if (lower.includes("/brand") || lower.includes("/template")) {
    return { ok: false, reason: "template / brand links are not allowed for QRs" };
  }

  // Durable share forms:
  //   /design/{id}/view
  //   /design/{id}/{title-slug}/view   (common Canva share shape)
  //   /s/{code}
  const isDesignView = /^\/design\/[^/]+(?:\/[^/]+)?\/view$/i.test(path);
  const isShortShare = /^\/s\/[^/]+$/i.test(path);
  if (!isDesignView && !isShortShare) {
    return {
      ok: false,
      reason: "need /design/.../view or /s/... share URL",
    };
  }

  // Canonical form: drop hash; keep search (Canva sometimes needs ?ui=... on view links).
  url.hash = "";
  return { ok: true, url: url.toString() };
}

export function assertCanvaShareUrl(raw) {
  const result = normalizeCanvaShareUrl(raw);
  if (!result.ok) {
    throw new Error(`Invalid Canva share URL (${result.reason}): ${raw}`);
  }
  return result.url;
}
