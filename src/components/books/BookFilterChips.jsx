import React from "react";
import { AGE_BANDS, FORMATS, SKILLS, THEME_ORDER, themeLabel } from "@/lib/bookFilters";
import { LANGUAGES, languageLabel } from "@/lib/languages";

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-3 py-2 rounded-full border text-sm font-semibold transition-colors ${
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-card border-border text-foreground/80 hover:border-primary/40"
      }`}
    >
      {children}
    </button>
  );
}

function Row({ label, children }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

// The toggle chips for every book filter, shared by the inline desktop row and
// the mobile slide-up panel. Every value comes from the data a book already has.
export default function BookFilterChips({ state, onToggle, seriesOptions = [], languageCounts = {} }) {
  // Only a language the counted shelf really holds none of is "coming soon".
  const countsKnown = Object.keys(languageCounts || {}).length > 0;
  return (
    <div className="space-y-5">
      <Row label="Age">
        {AGE_BANDS.map((b) => (
          <Chip key={b.id} active={state.ages.includes(b.id)} onClick={() => onToggle("age", b.id)}>
            {b.label}
          </Chip>
        ))}
      </Row>

      {/* Every language is listed; one with no titles yet says so rather than
          offering a filter that leads to an empty shelf. */}
      <Row label="Language">
        {LANGUAGES.map((lang) => {
          const count = languageCounts[lang.id] || 0;
          // Only a language the counted shelf really holds none of is "coming
          // soon"; English is always a real filter, even before it has loaded.
          if (countsKnown && count === 0 && lang.id !== "en") {
            return (
              <span key={lang.id} className="px-3 py-2 text-sm font-semibold text-muted-foreground/60">
                {languageLabel(lang.id)} — coming soon
              </span>
            );
          }
          return (
            <Chip
              key={lang.id}
              active={(state.languages || []).includes(lang.id)}
              onClick={() => onToggle("language", lang.id)}
            >
              {count ? `${languageLabel(lang.id)} · ${count}` : languageLabel(lang.id)}
            </Chip>
          );
        })}
      </Row>

      <Row label="Theme">
        {THEME_ORDER.map((t) => (
          <Chip key={t} active={state.themes.includes(t)} onClick={() => onToggle("theme", t)}>
            {themeLabel(t)}
          </Chip>
        ))}
      </Row>

      <Row label="Skill">
        {SKILLS.map((s) => (
          <Chip key={s.id} active={state.skills.includes(s.id)} onClick={() => onToggle("skill", s.id)}>
            {s.label}
          </Chip>
        ))}
      </Row>

      <Row label="Format">
        {FORMATS.map((f) => (
          <Chip key={f.id} active={state.formats.includes(f.id)} onClick={() => onToggle("format", f.id)}>
            {f.label}
          </Chip>
        ))}
      </Row>

      {seriesOptions.length > 0 && (
        <Row label="Series">
          {seriesOptions.map((s) => (
            <Chip
              key={s.value}
              active={state.series.includes(s.value)}
              onClick={() => onToggle("series", s.value)}
            >
              {s.label}
            </Chip>
          ))}
        </Row>
      )}
    </div>
  );
}