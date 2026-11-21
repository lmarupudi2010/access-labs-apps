import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";

// The one book this card belongs to: the English edition of Life of Positive
// Thinking and Growth. Its Telugu edition is a separate book record with its own
// slug, so the card never appears there.
export const AFFIRMATION_BOOK_SLUG = "life-of-positive-thinking-and-growth";
const BOOK_TITLE = "Life of Positive Thinking and Growth";
const READER_PATH = "/read-along/6aff70e9658c203e9267b62a";

// The day of the year in the visitor's own time zone, so the card turns over at
// their local midnight rather than the server's.
function dayOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 1);
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((today - start) / 86400000) + 1;
}

// "Thought for the day": one of the book's own affirmations, the same one for
// every visitor on a given day. The sentences come from the book's pages through
// a small server call (page text is never read in the browser); nothing here
// writes them, and an empty list shows nothing at all.
export default function ThoughtForTheDay({ book }) {
  const [affirmations, setAffirmations] = useState(null);
  const [today, setToday] = useState(() => new Date());

  const slug = String(book?.slug || "");
  const language = String(book?.language || "en").toLowerCase();
  const enabled = slug === AFFIRMATION_BOOK_SLUG && language.startsWith("en");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    base44.functions
      .invoke("thoughtForTheDay", {})
      .then((res) => {
        if (cancelled) return;
        const list = res?.data?.affirmations;
        setAffirmations(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setAffirmations([]);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  // Keep the card on the right day if the page is left open past midnight.
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(() => setToday(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, [enabled]);

  if (!enabled || !affirmations || affirmations.length === 0) return null;

  const affirmation = affirmations[dayOfYear(today) % affirmations.length];

  return (
    <section
      aria-labelledby="thought-for-the-day"
      className="mt-6 max-w-xl rounded-2xl border border-border bg-card px-5 py-5 soft-shadow"
    >
      <p
        id="thought-for-the-day"
        className="text-xs font-bold uppercase tracking-wide text-muted-foreground"
      >
        Thought for the day
      </p>
      <p className="mt-2 font-heading text-xl leading-snug text-foreground sm:text-2xl">
        {affirmation}
      </p>
      <p className="mt-3 text-sm">
        <Link to={READER_PATH} className="font-semibold text-primary hover:underline">
          From {BOOK_TITLE}
        </Link>
      </p>
    </section>
  );
}