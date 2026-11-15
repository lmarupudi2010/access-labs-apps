import React from "react";
import { Star } from "lucide-react";
import useBookRatings from "@/hooks/useBookRatings";

// A book's star rating on a catalogue card. Shown only when the book has at
// least one approved review, with the number of reviews beside the average; a
// book with none shows nothing at all rather than an empty rating.
export default function CardRating({ bookId, className = "" }) {
  const ratings = useBookRatings();
  const rating = ratings[bookId];
  if (!rating || !rating.count) return null;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs text-muted-foreground ${className}`}>
      <Star className="w-3.5 h-3.5 fill-accent text-accent" aria-hidden="true" />
      <span className="font-bold text-foreground">{rating.average.toFixed(1)}</span>
      <span>
        · {rating.count} {rating.count === 1 ? "review" : "reviews"}
      </span>
    </span>
  );
}