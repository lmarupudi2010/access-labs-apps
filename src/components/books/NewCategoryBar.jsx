import React from "react";
import { NEW_KINDS } from "@/lib/newKinds";

// Shown only after New has opened the new-items library. Each button keeps
// the reader on this page and narrows it to that one category.
export default function NewCategoryBar({ selected, onSelect }) {
  return (
    <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="New item categories">
      {NEW_KINDS.map((kind) => {
        const on = selected === kind.id;
        return (
          <button
            key={kind.id}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(kind.id)}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-semibold ${
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary/40"
            }`}
          >
            {kind.label}
          </button>
        );
      })}
    </div>
  );
}
