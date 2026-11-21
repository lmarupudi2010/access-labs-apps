import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// The one book whose pages carry affirmations: the English edition of Life of
// Positive Thinking and Growth. Its Telugu edition is a separate book record with
// its own slug, so nothing here applies to it.
export const AFFIRMATION_BOOK_SLUG = "life-of-positive-thinking-and-growth";

export function isAffirmationBook(book) {
  const slug = String(book?.slug || "");
  const language = String(book?.language || "en").toLowerCase();
  return slug === AFFIRMATION_BOOK_SLUG && language.startsWith("en");
}

// The sentences come from the book's own pages through a small server call (page
// text is never read in the browser). One request per page load, shared by every
// card that shows them.
let request = null;
function loadAffirmations() {
  if (!request) {
    request = base44.functions
      .invoke("thoughtForTheDay", {})
      .then((res) => {
        const list = res?.data?.affirmations;
        return Array.isArray(list) ? list : [];
      })
      .catch(() => {
        // A failed load may be tried again on the next visit.
        request = null;
        return [];
      });
  }
  return request;
}

// Every affirmation in the book, in page order, or null while they are loading.
export function useAffirmations(book) {
  const enabled = isAffirmationBook(book);
  const [affirmations, setAffirmations] = useState(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadAffirmations().then((list) => {
      if (!cancelled) setAffirmations(list);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { enabled, affirmations };
}