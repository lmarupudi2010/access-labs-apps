import { useEffect, useState } from "react";

// The admin "View as" preview.
//
// The choice lives only in this browser tab (sessionStorage) — it is never written to
// the database. While a visitor mode is on, the site hides the admin's own unlocks and
// Club status and uses the chosen country for currency, so prices, buttons and locked
// read-alongs render exactly as a customer in that country sees them.
const KEY = "admin_preview_country";
const EVENT = "admin-preview-change";

function read() {
  if (typeof window === "undefined") return "";
  try {
    const value = sessionStorage.getItem(KEY);
    return value === "US" || value === "IN" ? value : "";
  } catch {
    return "";
  }
}

// "" when the owner is browsing normally, "US" or "IN" while previewing as a visitor.
export function getPreviewCountry() {
  return read();
}

export function setPreviewCountry(code) {
  try {
    if (code === "US" || code === "IN") sessionStorage.setItem(KEY, code);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* a browser that blocks sessionStorage just keeps the normal view */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function usePreviewCountry() {
  const [country, setCountry] = useState(read);
  useEffect(() => {
    const sync = () => setCountry(read());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return country;
}