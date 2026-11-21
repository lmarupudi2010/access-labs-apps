import React from "react";
import { Link } from "react-router-dom";
import { Languages } from "lucide-react";
import { siblingEdition } from "@/lib/editionPairs";

// English / తెలుగు for a book the catalogue holds in both languages. It sits at
// the top of the book page and stays there while the page scrolls, so a visitor
// can move between the two texts at any point. Each option leads to that
// edition's own page, and the edition being read is the one marked active.
const LABELS = { en: "English", te: "తెలుగు" };

export default function BookLanguageToggle({ book }) {
  const sibling = siblingEdition(book);
  if (!sibling) return null;

  const current = String(book?.language || "en").toLowerCase().startsWith("te") ? "te" : "en";
  const other = current === "te" ? "en" : "te";

  return (
    <div className="sticky top-16 md:top-20 z-30 mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 px-3 py-2 soft-shadow backdrop-blur">
      <span className="inline-flex items-center gap-2 pl-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        <Languages className="w-4 h-4 text-primary" aria-hidden="true" />
        Language
      </span>
      <div
        role="group"
        aria-label="Book language"
        className="inline-flex items-center rounded-full border border-border bg-background p-0.5"
      >
        {["en", "te"].map((code) =>
          code === current ? (
            <span
              key={code}
              aria-current="true"
              className="px-3.5 py-1.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold"
            >
              {LABELS[code]}
            </span>
          ) : (
            <Link
              key={code}
              to={`/books/${sibling.slug}`}
              aria-label={`Read this book in ${LABELS[other]}`}
              className="px-3.5 py-1.5 rounded-full text-sm font-semibold text-foreground/70 hover:text-foreground hover:bg-muted"
            >
              {LABELS[code]}
            </Link>
          )
        )}
      </div>
    </div>
  );
}