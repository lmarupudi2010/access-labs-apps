import React from "react";

// Progress towards the pilot goal, one card per language: how many of the 20
// pilot stories have been read by a reviewer and are ready to publish. A card
// also filters the list below to that language.
export default function LanguageProgress({ languages, active, onSelect, target = 20 }) {
  if (!languages || languages.length === 0) return null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
          Ready to publish · {target} pilot stories per language
        </h2>
        {active !== "all" && (
          <button
            type="button"
            onClick={() => onSelect("all")}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Show all languages
          </button>
        )}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {languages.map((lang) => {
          const reviewed = lang.reviewed;
          const pct = Math.min(100, Math.round((reviewed / target) * 100));
          const isActive = active === lang.code;
          return (
            <li key={lang.code}>
              <button
                type="button"
                onClick={() => onSelect(isActive ? "all" : lang.code)}
                aria-pressed={isActive}
                className={`w-full rounded-xl border p-3 text-left transition-colors ${
                  isActive
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-foreground">{lang.label}</span>
                  <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                    {lang.total} in studio
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  <span className="font-bold text-foreground">{reviewed}</span> of {target} reviewed
                </p>
                <div
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={target}
                  aria-valuenow={reviewed}
                  aria-label={`${lang.label} reviewed`}
                >
                  <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {lang.machine > 0 ? `${lang.machine} to review` : "Nothing waiting"}
                  {lang.published > 0 ? ` · ${lang.published} published` : ""}
                </p>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}