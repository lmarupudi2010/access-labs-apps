// The store-build flag. It lives on the SiteSetting record as `storeBuild`
// (default off) and is read once per page load by StoreModeProvider. A module
// flag as well as React context, so libraries outside the React tree — the
// analytics guard, for one — can honour it.
let storeBuildOn = false;

export function setStoreBuild(on) {
  storeBuildOn = on === true;
}

export function isStoreBuild() {
  return storeBuildOn;
}

// True for anything that takes the visitor out of the app: another origin, an
// email client, or a phone dialler. In-app routes and in-page anchors are not.
export function isOutwardHref(href) {
  const value = String(href || "").trim();
  if (!value) return false;
  if (/^(mailto:|tel:)/i.test(value)) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:/i.test(value)) return false;
  try {
    const url = new URL(value, window.location.origin);
    return url.origin !== window.location.origin;
  } catch {
    return false;
  }
}

// True for the in-app routes that lead to a payment.
export function isPaymentHref(href) {
  const value = String(href || "").trim();
  if (!value) return false;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return false;
    return /^\/checkout\/?$/i.test(url.pathname);
  } catch {
    return false;
  }
}