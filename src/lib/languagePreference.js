// Site-wide reading language preference. Stored on the device (localStorage)
// so visitors — not just signed-in users — keep their chosen language while
// browsing and reading. The header dropdown writes it; the reader reads it.

const STORAGE_KEY = "app_language";
const CHANGE_EVENT = "app-language-change";

export function getLanguagePreference() {
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem(STORAGE_KEY) || "en";
  } catch {
    return "en";
  }
}

// True once a language has been explicitly chosen (so saved reader preferences
// never override a deliberate site-wide choice).
export function hasLanguagePreference() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) != null;
  } catch {
    return false;
  }
}

export function setLanguagePreference(code) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* storage unavailable — the choice simply won't persist */
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: code }));
}

export function subscribeLanguagePreference(handler) {
  const listener = (e) => handler(e.detail);
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}