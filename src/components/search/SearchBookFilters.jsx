import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { AGE_BANDS } from "@/lib/ageBands";
import { THEME_ORDER, bandForLowestAge, themeLabel, themeTags } from "@/lib/bookFilters";
import { readingLevelOptionsFor } from "@/lib/bookLevelFacts";

// The genre, age, reading-level and series checkboxes offered on the search page. Every option
// comes from the books the search actually found, so no checkbox can lead to an
// empty shelf.
export function filterOptionsFor(books) {
  const genres = new Set();
  const ages = new Set();
  const series = new Map();
  (books || []).forEach((book) => {
    themeTags(book).forEach((tag) => genres.add(tag));
    const band = bandForLowestAge(book);
    if (band) ages.add(band);
    if (book.series && book.seriesName) series.set(book.series, book.seriesName);
  });
  return {
    genres: THEME_ORDER.filter((tag) => genres.has(tag)),
    ages: AGE_BANDS.filter((band) => ages.has(band.id)),
    series: Array.from(series, ([value, label]) => ({ value, label })).sort((a, b) =>
      a.label.localeCompare(b.label)
    ),
  };
}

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

export default function SearchBookFilters({ books, state, onToggle, onClear }) {
  const options = filterOptionsFor(books);
  const levelOptions = readingLevelOptionsFor(books);
  const levels = state.levels || [];
  const labels = state.labels || [];
  const activeCount =
    state.genres.length + state.ages.length + levels.length + labels.length + state.series.length;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-bold text-foreground">
          <SlidersHorizontal className="w-4 h-4 text-primary" /> Refine results
        </h3>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="text-sm font-semibold text-primary hover:text-accent transition-colors"
          >
            Clear all ({activeCount})
          </button>
        )}
      </div>

      <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Group title="Genre">
          {options.genres.length === 0 ? (
            <p className="text-sm text-muted-foreground/70">No genres in these results.</p>
          ) : (
            options.genres.map((tag) => (
              <Check
                key={tag}
                label={themeLabel(tag)}
                checked={state.genres.includes(tag)}
                onChange={() => onToggle("genre", tag)}
              />
            ))
          )}
        </Group>

        <Group title="Age group">
          {options.ages.length === 0 ? (
            <p className="text-sm text-muted-foreground/70">No age groups in these results.</p>
          ) : (
            options.ages.map((band) => (
              <Check
                key={band.id}
                label={band.label}
                checked={state.ages.includes(band.id)}
                onChange={() => onToggle("age", band.id)}
              />
            ))
          )}
        </Group>

        {/* The site's 1–12 scale first, then the label printed on the book
            itself; a label is never turned into a number. */}
        <Group title="Reading level">
          {levelOptions.bands.length === 0 && levelOptions.labels.length === 0 ? (
            <p className="text-sm text-muted-foreground/70">No reading levels in these results.</p>
          ) : (
            <>
              {levelOptions.bands.map((band) => (
                <Check
                  key={band.id}
                  label={band.label}
                  checked={levels.includes(band.id)}
                  onChange={() => onToggle("level", band.id)}
                />
              ))}
              {levelOptions.labels.length > 0 && (
                <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Book&rsquo;s own label
                </p>
              )}
              {levelOptions.labels.map((option) => (
                <Check
                  key={option.label}
                  label={option.label}
                  checked={labels.includes(option.label)}
                  onChange={() => onToggle("readingLevel", option.label)}
                />
              ))}
            </>
          )}
        </Group>

        <Group title="Series">
          {options.series.length === 0 ? (
            <p className="text-sm text-muted-foreground/70">No series in these results.</p>
          ) : (
            options.series.map((option) => (
              <Check
                key={option.value}
                label={option.label}
                checked={state.series.includes(option.value)}
                onChange={() => onToggle("series", option.value)}
              />
            ))
          )}
        </Group>
      </div>
    </div>
  );
}