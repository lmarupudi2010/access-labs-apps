import React from "react";
import { BookOpen, BookMarked } from "lucide-react";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";

// The library's two tabs. The selection is the address itself — format=fiction
// for the children's stories, category=Non-Fiction for the factual ones — so a
// reload or a shared link always lands on the same view, and the counts are the
// exact number of published books behind each tab. Novels are not on this tab.
const TABS = [
  { id: "fiction", label: "Stories", icon: BookOpen },
  { id: "non-fiction", label: "Non-Fiction", icon: BookMarked },
];

export default function GenreTabs({ tab, counts, onChange }) {
  const { t } = useSiteLanguage();
  return (
    <div role="tablist" aria-label="Stories or non-fiction" className="flex flex-wrap items-center gap-2">
      {TABS.map(({ id, label, icon: Icon }) => {
        const active = tab === id;
        const count = id === "fiction" ? counts.fiction : counts.nonFiction;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(active ? "" : id)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground/80 hover:border-primary hover:text-primary"
            }`}
          >
            <Icon className="h-4 w-4" />
            {t(label)}
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              {counts.ready ? count : "·"}
            </span>
          </button>
        );
      })}
    </div>
  );
}