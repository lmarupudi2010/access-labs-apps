import React from "react";
import { BadgeCheck } from "lucide-react";

// The human-review state of a Spanish translation. The public site shows
// "Traducción revisada" only after an admin has actually read the translation
// and ticked the flag; until then a reader sees nothing and an admin sees the
// pending note. A machine translation is never presented as reviewed.
export default function SpanishEditionBadge({ book, isAdmin = false, className = "" }) {
  if (!book?.hasSpanishEdition) return null;
  if (book.spanishReviewedByHuman) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary ${className}`}
      >
        <BadgeCheck className="w-3.5 h-3.5" strokeWidth={2} />
        Traducción revisada
      </span>
    );
  }
  if (!isAdmin) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground ${className}`}
    >
      TO CONFIRM: human review pending
    </span>
  );
}