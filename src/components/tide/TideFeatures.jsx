import React from "react";
import { BookOpen, Headphones, Highlighter, Languages } from "lucide-react";

// The thin band under the hero: what a reader actually gets, in four short
// lines. Kept to facts the site can back — the reader, the highlighting, the
// second edition, and what a purchase unlocks.
const ITEMS = [
  {
    Icon: Headphones,
    label: "Read-along narration",
    body: "Every page read aloud, at the pace you choose.",
  },
  {
    Icon: Highlighter,
    label: "Word highlighting",
    body: "Follow each sentence as it is spoken.",
  },
  {
    Icon: Languages,
    label: "English & Telugu",
    body: "The same story, in either edition.",
  },
  {
    Icon: BookOpen,
    label: "Yours to keep",
    body: "One purchase unlocks it on your account.",
  },
];

export default function TideFeatures() {
  return (
    <section className="border-b border-border bg-card/60">
      <div className="container-pad mx-auto grid max-w-pad gap-y-8 py-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-0">
        {ITEMS.map(({ Icon, label, body }, i) => (
          <div
            key={label}
            className={`lg:px-7 ${i > 0 ? "lg:border-l lg:border-border" : "lg:pl-0"}`}
          >
            <Icon className="h-4 w-4 text-coral" strokeWidth={1.8} />
            <p className="mt-3 font-body text-[11px] font-bold uppercase tracking-[0.2em] text-foreground/70">
              {label}
            </p>
            <p className="mt-1.5 max-w-[26ch] font-serif text-[15px] leading-relaxed text-foreground/60">
              {body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}