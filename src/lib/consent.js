import { base44 } from "@/api/base44Client";
import { isStoreBuild } from "@/lib/storeBuild";

// One saved consent choice for the whole site. Stored in localStorage, reported
// to Google Consent Mode v2 so any tag on the page can wait for it, and read by
// the app's own analytics before it records anything.
const KEY = "accesslabs-consent-v1";
export const CONSENT_ORIGIN = "accesslabs-consent-origin";

export function readConsent() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function analyticsAllowed() {
  if (isStoreBuild()) return false;
  return readConsent()?.analytics === true;
}

// All four keys are always sent — Consent Mode treats a missing key as unknown.
function pushConsentUpdate(analytics) {
  if (isStoreBuild()) return;
  try {
    window.dataLayer = window.dataLayer || [];
    const gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    gtag("consent", "update", {
      analytics_storage: analytics ? "granted" : "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  } catch {
    /* consent signalling is best effort */
  }
}

export function saveConsent(analytics) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ analytics: !!analytics, at: new Date().toISOString() }));
  } catch {
    /* storage blocked — the choice still applies for this page */
  }
  pushConsentUpdate(analytics);
}

// Re-send a saved choice on every page load: dataLayer starts empty each time.
export function replaySavedConsent() {
  const saved = readConsent();
  if (saved) pushConsentUpdate(saved.analytics === true);
}

export function openConsentBanner() {
  window.dispatchEvent(new Event("accesslabs-consent-open"));
}

// Every analytics call in the app goes through the SDK's track(). Wrapping it
// once means no event is recorded before the visitor accepts.
export function installConsentGuard() {
  const analytics = base44?.analytics;
  if (!analytics || typeof analytics.track !== "function" || analytics.__consentGuarded) return;
  const original = analytics.track.bind(analytics);
  analytics.track = (payload) => {
    if (!analyticsAllowed()) return undefined;
    try {
      return original(payload);
    } catch {
      return undefined;
    }
  };
  analytics.__consentGuarded = true;
}