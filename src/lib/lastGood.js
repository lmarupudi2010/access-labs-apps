// The last good answer from a lookup that reads the whole catalogue, kept on
// this device. A failed request then leaves the page with the figures it showed
// a moment ago instead of blank ones.
const prefix = "lastGood:";

export function rememberLastGood(key, value) {
  try {
    window.localStorage.setItem(`${prefix}${key}`, JSON.stringify(value));
  } catch {
    // Private mode or a full quota: the answer is still returned, just not kept.
  }
}

export function recallLastGood(key) {
  try {
    const raw = window.localStorage.getItem(`${prefix}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed == null ? null : parsed;
  } catch {
    return null;
  }
}