import React from "react";

// The shelf's category row: one chip per category, with how many items sit under
// it, so a parent can see the shape of the whole shelf before choosing.
export default function PrintableLibraryCategories({ options, value, onChange }) {
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 hide-scrollbar" role="group" aria-label="Filter by category">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary/40"
            }`}
          >
            {option.label}
            <span className={`text-xs font-bold ${active ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
              {option.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}