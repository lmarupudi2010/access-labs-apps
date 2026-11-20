import React from "react";
import {
  AGE_BANDS,
  CATEGORY_ORDER,
  FORMATS,
  LENGTH_BANDS,
  PRICE_FILTERS,
  SKILLS,
  THEME_ORDER,
  themeLabel,
} from "@/lib/bookFilters";
import { categoryLabel } from "@/lib/categoryLabels";
import { LEVEL_BANDS } from "@/lib/readingLevels";
import { LANGUAGES, languageLabel } from "@/lib/languages";

function Group({ title, children }) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-foreground mb-3">{title}</h4>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function Check({ label, checked, onChange }) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="w-4 h-4 rounded accent-[hsl(var(--primary))]"
      />
      <span className="text-sm text-foreground/80">{label}</span>
    </label>
  );
}

// Age · category · price · theme · reading length · series, all checkbox groups
// mirroring the catalogue's existing filter styling.
export default function LibraryFilterPanel({
  state,
  onToggle,
  onClear,
  hasActive,
  seriesOptions,
  standardOptions = [],
  languageCounts = {},
  // Both lists come from the catalogue itself: a band needs at least five books
  // and a price option must be a price a book is really sold at.
  ageBands = AGE_BANDS,
  priceFilters = PRICE_FILTERS,
  // Only the categories the grid holds, so no option leads to an empty page.
  categories = CATEGORY_ORDER,
}) {
  // A language is only called "coming soon" once the shelf has really been
  // counted and holds none of its titles.
  const countsKnown = Object.keys(languageCounts || {}).length > 0;
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-foreground">Filters</h3>
        {hasActive && (
          <button onClick={onClear} className="text-sm font-semibold text-primary hover:text-accent">
            Clear all
          </button>
        )}
      </div>

      <Group title="Age">
        {ageBands.map((b) => (
          <Check
            key={b.id}
            // The top band is the one a parent looks for by name, so it says who
            // it is for.
            label={b.id === "13+" ? "13+ (teens and adults)" : b.label}
            checked={state.ages.includes(b.id)}
            onChange={() => onToggle("age", b.id)}
          />
        ))}
      </Group>

      {/* Every language is listed, but one the shelf has no titles in yet says so
          rather than offering a filter that leads to an empty page. */}
      <Group title="Language">
        {LANGUAGES.map((lang) => {
          const count = languageCounts[lang.id] || 0;
          // English is the language every title is written in, so it is always a
          // real filter — never "coming soon", even before the shelf has loaded.
          if (countsKnown && count === 0 && lang.id !== "en") {
            return (
              <p key={lang.id} className="text-sm text-muted-foreground/60">
                {languageLabel(lang.id)} — coming soon
              </p>
            );
          }
          return (
            <Check
              key={lang.id}
              label={count ? `${languageLabel(lang.id)} · ${count}` : languageLabel(lang.id)}
              checked={(state.languages || []).includes(lang.id)}
              onChange={() => onToggle("language", lang.id)}
            />
          );
        })}
      </Group>

      {/* Teaching standards only appear for a verified teacher's account. */}
      {standardOptions.length > 0 && (
        <Group title="Teaching standard">
          {standardOptions.map((option) => (
            <Check
              key={option.value}
              label={option.label}
              checked={(state.standards || []).includes(option.value)}
              onChange={() => onToggle("standard", option.value)}
            />
          ))}
        </Group>
      )}

      <Group title="Reading level">
        {LEVEL_BANDS.map((b) => (
          <Check
            key={b.id}
            label={`${b.name} (${b.min}–${b.max})`}
            checked={(state.levels || []).includes(b.id)}
            onChange={() => onToggle("level", b.id)}
          />
        ))}
      </Group>

      <Group title="Category">
        {categories.map((c) => (
          <Check
            key={c}
            label={categoryLabel(c)}
            checked={state.categories.includes(c)}
            onChange={() => onToggle("category", c)}
          />
        ))}
      </Group>

      <Group title="Price">
        {priceFilters.map((b) => (
          <Check
            key={b.id}
            label={b.label}
            checked={state.prices.includes(b.id)}
            onChange={() => onToggle("price", b.id)}
          />
        ))}
      </Group>

      <Group title="Theme">
        {THEME_ORDER.map((t) => (
          <Check
            key={t}
            label={themeLabel(t)}
            checked={state.themes.includes(t)}
            onChange={() => onToggle("theme", t)}
          />
        ))}
      </Group>

      <Group title="Skill">
        {SKILLS.map((s) => (
          <Check
            key={s.id}
            label={s.label}
            checked={(state.skills || []).includes(s.id)}
            onChange={() => onToggle("skill", s.id)}
          />
        ))}
      </Group>

      <Group title="Format">
        {FORMATS.map((f) => (
          <Check
            key={f.id}
            label={f.label}
            checked={(state.formats || []).includes(f.id)}
            onChange={() => onToggle("format", f.id)}
          />
        ))}
      </Group>

      <Group title="Reading length">
        {LENGTH_BANDS.map((b) => (
          <Check
            key={b.id}
            label={b.label}
            checked={state.lengths.includes(b.id)}
            onChange={() => onToggle("length", b.id)}
          />
        ))}
      </Group>

      {seriesOptions.length > 0 && (
        <Group title="Series">
          {seriesOptions.map((s) => (
            <Check
              key={s.value}
              label={`${s.label} · ${s.count}`}
              checked={state.series.includes(s.value)}
              onChange={() => onToggle("series", s.value)}
            />
          ))}
        </Group>
      )}
    </div>
  );
}