import React from "react";
import { Layers } from "lucide-react";

// Where this book sits in its own series: "Book 3 of 6". The position comes from
// the series' reading order — the same order the series navigation at the foot of
// the page uses — falling back to the book's own series_number while that order is
// still loading. A stand-alone title, or a series holding only this book, shows
// nothing at all.
export default function SeriesPositionLabel({ book, seriesOrder = [], total = null }) {
  if (!book?.series) return null;

  const order = Array.isArray(seriesOrder) ? seriesOrder : [];
  const index = order.findIndex((b) => b.id === book.id);
  const position = index >= 0 ? index + 1 : Number(book.series_number) || 0;
  const count = Number.isFinite(total) && total > 0 ? total : order.length;

  if (position < 1 || count < 2 || position > count) return null;

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
      <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      Book {position} of {count}
    </span>
  );
}