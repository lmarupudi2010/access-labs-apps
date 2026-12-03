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
import { BOOK_TYPE_LABELS, PRINTABLE_TYPES } from "@/lib/bookType";
import { LEVEL_BANDS } from "@/lib/readingLevels";
import { LANGUAGES, languageLabel } from "@/lib/languages";
import { STAGE_BANDS } from "@/lib/levelBands";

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
  // The level bands the shelf really holds, each with its live count.
  levelBands = LEVEL_BANDS,
  // Easy / Growing / Confident, each only while the shelf holds one.
  stageBands = STAGE_BANDS,
}) {
  // The language list comes from the shelf itself: a language is offered only
  // while published books are really readable in it, with its live count. No
  // language is listed from a fixed list or marked "coming soon".
  const languagesOnShelf = LANGUAGES.filter((lang) => (languageCounts[lang.id] || 0) > 0);
  const printableTypes = categories.filter((type) => PRINTABLE_TYPES.includes(type));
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

      {/* Reading stage, right beside Age: the same question a parent asks, in
          three words. */}
      {stageBands.length > 0 && (
        <Group title="Reading stage">
          {stageBands.map((band) => (
            <Check
              key={band.id}
              label={`${band.label} (${band.ages})`}
              checked={(state.stages || []).includes(band.id)}
              onChange={() => onToggle("stage", band.id)}
            />
          ))}
        </Group>
      )}

      {/* The language filter appears only once the shelf holds more than one
          language, so it never offers a choice with a single answer. */}
      {languagesOnShelf.length > 1 && (
        <Group title="Language">
          {languagesOnShelf.map((lang) => (
            <Check
              key={lang.id}
              label={`${languageLabel(lang.id)} · ${languageCounts[lang.id]}`}
              checked={(state.languages || []).includes(lang.id)}
              onChange={() => onToggle("language", lang.id)}
            />
          ))}
        </Group>
      )}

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

      {levelBands.length > 0 && (
        <Group title="Reading level">
          {levelBands.map((b) => (
            <Check
              key={b.id}
              label={`${b.name} (${b.min}–${b.max})${b.count ? ` · ${b.count}` : ""}`}
              checked={(state.levels || []).includes(b.id)}
              onChange={() => onToggle("level", b.id)}
            />
          ))}
        </Group>
      )}

      <Group title="Category">
        {categories
          .filter((type) => !PRINTABLE_TYPES.includes(type))
          .map((type) => (
            <Check
              key={type}
              label={BOOK_TYPE_LABELS[type] || type}
              checked={state.categories.includes(type)}
              onChange={() => onToggle("category", type)}
            />
          ))}
        {/* Coloring books and activity workbooks share one shelf, and each can be
            listed on its own. */}
        {printableTypes.length > 0 && (
          <div className="mt-1 space-y-2.5 border-l-2 border-border pl-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Coloring Activity Workbooks
            </p>
            {printableTypes.map((type) => (
              <Check
                key={type}
                label={BOOK_TYPE_LABELS[type] || type}
                checked={state.categories.includes(type)}
                onChange={() => onToggle("category", type)}
              />
            ))}
          </div>
        )}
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