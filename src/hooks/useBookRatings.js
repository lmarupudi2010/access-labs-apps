import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { linkedReviews } from "@/lib/reviewStats";

// Every approved, account-backed book review, read once per visit and turned
// into a { bookId: { average, count } } lookup. A grid of cards then needs one
// read between them, not one per card, and a book with no approved review
// simply has no entry — so a card can show nothing at all for it.
let cache = null;
let inflight = null;

function load() {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = base44.entities.Review
      .filter({ targetType: "Book", status: "approved" }, "-created_date", 1000)
      .then((rows) => {
        const totals = {};
        for (const review of linkedReviews(rows)) {
          const entry = totals[review.targetId] || { sum: 0, count: 0 };
          entry.sum += Number(review.rating) || 0;
          entry.count += 1;
          totals[review.targetId] = entry;
        }
        const summary = {};
        for (const [bookId, entry] of Object.entries(totals)) {
          if (!entry.count) continue;
          summary[bookId] = { average: entry.sum / entry.count, count: entry.count };
        }
        cache = summary;
        return summary;
      })
      .catch(() => {
        cache = {};
        return {};
      });
  }
  return inflight;
}

export default function useBookRatings() {
  const [ratings, setRatings] = useState(cache || {});

  useEffect(() => {
    let cancelled = false;
    load().then((summary) => {
      if (!cancelled) setRatings(summary);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return ratings;
}