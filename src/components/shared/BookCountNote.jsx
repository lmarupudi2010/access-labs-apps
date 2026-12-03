import React from "react";
import { showCount } from "@/lib/catalogCounts";

// One book total, worded the same way everywhere it appears: the number of
// published books in the library, counted live, with the one line that says
// what is inside that number.
export const BOOK_COUNT_NOTE =
  "stories, non-fiction, coloring and activity books — every title in the library";

export default function BookCountNote({ counts, className = "" }) {
  const total = counts?.books;
  if (total == null) return null;
  return (
    <p className={`text-sm text-muted-foreground ${className}`}>
      <span className="font-bold text-foreground">{showCount(total)} books</span> — {BOOK_COUNT_NOTE}
    </p>
  );
}