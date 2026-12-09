import React from "react";
import { BookOpen } from "lucide-react";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";

// One library shelf for stories and non-fiction. Opening it shows both. The
// switch inside picks both, stories only, or non-fiction only, and the address
// keeps that choice: shelf=both, format=fiction, or category=Non-Fiction.
const FOCUS = [
  { id: "all", label: "All" },
  { id: "fiction", label: "Stories" },
  { id: "non-fiction", label: "Non-Fiction" },
];

function Count({ value, ready, active }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
        active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
      }`}
    >
      {ready ? value : "·"}
    </span>
  );
}

export default function GenreTabs({ open, focus, counts, onOpenChange, onFocus }) {
  const { t } = useSiteLanguage();
  const total = counts.fiction + counts.nonFiction;
  const countFor = (id) => (id === "fiction" ? counts.fiction : id === "non-fiction" ? counts.nonFiction : total);

  return (
    <div>
      <div role="tablist" aria-label="Library shelves">
        <button
          type="button"
          role="tab"
          id="reading-shelf-tab"
          aria-selected={open}
          aria-controls="reading-shelf-panel"
          onClick={() => onOpenChange(!open)}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
            open
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground/80 hover:border-primary hover:text-primary"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          {t("Stories & Non-Fiction")}
          <Count value={total} ready={counts.ready} active={open} />
        </button>
      </div>
      {open && (
        <div
          role="tabpanel"
          id="reading-shelf-panel"
          aria-labelledby="reading-shelf-tab"
          className="mt-3"
        >
          <div role="group" aria-label="Stories or non-fiction" className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-muted/40 p-1">
            {FOCUS.map(({ id, label }) => {
              const selected = focus === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onFocus(id)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                    selected
                      ? "bg-card text-foreground shadow-sm"
                      : "text-foreground/70 hover:text-foreground"
                  }`}
                >
                  {t(label)}
                  <Count value={countFor(id)} ready={counts.ready} active={false} />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
