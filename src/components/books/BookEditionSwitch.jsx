import React from "react";
import { Link } from "react-router-dom";
import { Languages } from "lucide-react";
import { languageLabel } from "@/lib/languages";

// Every published edition of the same story, side by side: the English book, its
// Telugu edition, a Hindi or Tamil one when it exists. Editions are recognised by
// their address without the trailing language word, so a family reading in one
// language can always reach the other versions of the same story.
export default function BookEditionSwitch({ book, editions }) {
  if (!book || !Array.isArray(editions) || editions.length < 2) return null;
  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-border bg-card p-1">
      <span className="inline-flex items-center gap-1.5 pl-2 pr-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        <Languages className="w-3.5 h-3.5" aria-hidden="true" />
        Editions
      </span>
      {editions.map((edition) => {
        const active = edition.id === book.id;
        const label = languageLabel(edition.language || "en") || "English";
        return active ? (
          <span
            key={edition.id}
            aria-current="true"
            className="px-3 py-1.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold"
          >
            {label}
          </span>
        ) : (
          <Link
            key={edition.id}
            to={`/books/${edition.slug || edition.id}`}
            className="px-3 py-1.5 rounded-full text-sm font-semibold text-foreground/70 hover:text-foreground"
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}