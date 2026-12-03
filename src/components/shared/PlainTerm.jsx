import React from "react";
import { Link } from "react-router-dom";
import { HelpCircle } from "lucide-react";

// One plain-language line for a term a parent may not know, with a link to the
// FAQ. Deliberately short: it sits directly under the thing it explains, and it
// never repeats a price or a promise.
export const PLAIN_TERMS = {
  "read-along": "A book that reads itself aloud while your child follows the words.",
  "word-level narration": "Each word is spoken and lights up as it is read.",
  "parent prompts": "Short questions to ask your child after the story.",
  "age band": "The age group a book is written for.",
  "read-for-me": "A book that reads itself aloud, in five voices and three speeds.",
  "family-plus": "The plan that adds the printables and more child profiles.",
};

export default function PlainTerm({ term, className = "" }) {
  const text = PLAIN_TERMS[term];
  if (!text) return null;
  return (
    <p className={`flex items-start gap-1.5 text-xs text-muted-foreground ${className}`}>
      <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        <span className="font-semibold text-foreground/80">{text}</span>{" "}
        <Link to="/faq" className="underline underline-offset-2 hover:text-primary">
          What does this mean?
        </Link>
      </span>
    </p>
  );
}