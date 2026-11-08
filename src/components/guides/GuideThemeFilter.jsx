import React from "react";

// Theme chips above the guide list. The options are built from the guides
// themselves, so every chip leads to real guides and none filters to an empty
// list. Selecting a chip filters the list instantly, with no reload.
export default function GuideThemeFilter({ guides, active, onChange }) {
  const counts = new Map();
  for (const guide of guides) {
    const theme = (guide.theme || "").trim();
    if (!theme) continue;
    counts.set(theme, (counts.get(theme) || 0) + 1);
  }
  if (counts.size === 0) return null;

  const options = [{ value: "all", label: "All guides", count: guides.length }];
  [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .forEach(([theme, count]) => options.push({ value: theme, label: theme, count }));

  return (
    <div role="group" aria-label="Filter guides by theme" className="mt-10 flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === active;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={selected}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground/80 hover:border-coral/40 hover:text-coral"
            }`}
          >
            {option.label}
            <span
              className={`rounded-full px-1.5 text-[11px] font-bold ${
                selected ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              {option.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}