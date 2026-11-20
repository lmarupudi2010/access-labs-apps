// The one printed QR code carried by two editions of the same book: "Life of
// Positive Thinking and Growth". Page 12 of both interiors prints
// /listen/positive-thinking-and-growth, so that address asks which edition the
// reader wants once, remembers the answer in this browser, and then goes
// straight to that edition's reader.

// The address printed on the paper (a short address, not either book's slug).
export const PRINTED_LISTEN_SLUG = "positive-thinking-and-growth";

// The work both editions belong to, as derived from their own slugs.
export const LISTEN_WORK = "life-of-positive-thinking-and-growth";

export const LISTEN_EDITIONS = {
  en: { slug: "life-of-positive-thinking-and-growth", label: "Listen in English" },
  te: {
    slug: "life-of-positive-thinking-and-growth-telugu",
    label: "తెలుగులో వినండి (Listen in Telugu)",
  },
};

const KEY = `listen-edition:${PRINTED_LISTEN_SLUG}`;

// The edition this browser chose last time ("en" or "te"), or null.
export function readListenEdition() {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "en" || value === "te" ? value : null;
  } catch {
    return null;
  }
}

export function saveListenEdition(language) {
  try {
    if (language === "en" || language === "te") window.localStorage.setItem(KEY, language);
  } catch {
    // A browser that blocks storage simply asks again next time.
  }
}

// The reader address for one edition, opening on audio like every printed scan.
export function listenReaderPath(language) {
  const edition = LISTEN_EDITIONS[language];
  return edition ? `/read/${edition.slug}?source=qr` : "";
}