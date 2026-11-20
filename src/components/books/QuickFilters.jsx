import React from "react";
import { ChevronDown } from "lucide-react";
import { THEME_ORDER, themeLabel } from "@/lib/bookFilters";

// One labelled dropdown. The empty option is the way back to the whole shelf.
function Field({ id, label, emptyLabel, value, options, onChange }) {
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className={`appearance-none w-full pl-3.5 pr-9 py-2.5 rounded-xl border bg-card text-sm font-medium outline-none focus:border-primary cursor-pointer ${
          value ? "border-primary text-foreground" : "border-border text-foreground"
        }`}
      >
        <option value="">{emptyLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
        strokeWidth={1.75}
      />
    </div>
  );
}

// The three filters a parent reaches for first — age range, series and subject —
// offered as one-tap dropdowns above the grid, so they are on hand on a phone as
// well as in the sidebar. They write the same address the sidebar does, so the
// two stay in step and the view is still shareable as a link.
export default function QuickFilters({ state, onSet, ageBands, seriesOptions }) {
  const subjects = THEME_ORDER.map((slug) => ({ value: slug, label: themeLabel(slug) }));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3">
      <Field
        id="quick-age"
        label="Age range"
        emptyLabel="All ages"
        value={(state.ages || [])[0] || ""}
        options={ageBands.map((band) => ({ value: band.id, label: band.label }))}
        onChange={(value) => onSet("age", value)}
      />
      <Field
        id="quick-series"
        label="Series"
        emptyLabel="All series"
        value={(state.series || [])[0] || ""}
        options={seriesOptions}
        onChange={(value) => onSet("series", value)}
      />
      <Field
        id="quick-subject"
        label="Subject"
        emptyLabel="All subjects"
        value={(state.themes || [])[0] || ""}
        options={subjects}
        onChange={(value) => onSet("theme", value)}
      />
    </div>
  );
}