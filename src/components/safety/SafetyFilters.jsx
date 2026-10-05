import React from "react";
import {
  SP_AGE_BANDS,
  SP_AUDIENCES,
  SP_CATEGORIES,
  SP_FORMATS,
  SP_HAZARDS,
  SP_LANGUAGES,
} from "@/lib/safetyPrintables";

// Filter panel for the safety printables grid: country, language, age, category,
// hazard, format and audience. Each group is optional — an empty group means no
// filter. Drafts are already hidden upstream, so every option here is live.
function Group({ title, options, selected, onToggle }) {
  return (
    <div className="border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h3 className="font-bold text-foreground mb-2.5">{title}</h3>
      <div className="space-y-2">
        {options.map((option) => (
          <label key={option.value} className="flex items-center gap-2.5 text-sm text-foreground/80 cursor-pointer">
            <input
              type="checkbox"
              checked={selected.includes(option.value)}
              onChange={() => onToggle(option.value)}
              className="w-4 h-4 rounded border-border accent-primary"
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export default function SafetyFilters({ filters, onChange, onClear, activeCount, countryOptions = [] }) {
  const toggle = (key) => (value) => {
    const current = filters[key] || [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChange({ ...filters, [key]: next });
  };

  return (
    <aside className="rounded-2xl bg-card border border-border p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-foreground">Filters</h2>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="text-sm font-semibold text-primary hover:underline"
          >
            Clear
          </button>
        )}
      </div>
      <div className="space-y-4">
        {countryOptions.length > 0 && (
          <Group
            title="Country"
            options={countryOptions}
            selected={filters.countries || []}
            onToggle={toggle("countries")}
          />
        )}
        <Group
          title="Language"
          options={SP_LANGUAGES}
          selected={filters.languages || []}
          onToggle={toggle("languages")}
        />
        <Group
          title="Age"
          options={SP_AGE_BANDS.map((b) => ({ value: b.key, label: b.label }))}
          selected={filters.bands || []}
          onToggle={toggle("bands")}
        />
        <Group
          title="Category"
          options={SP_CATEGORIES.map((c) => ({ value: c, label: c }))}
          selected={filters.categories || []}
          onToggle={toggle("categories")}
        />
        <Group
          title="Hazard"
          options={SP_HAZARDS}
          selected={filters.hazards || []}
          onToggle={toggle("hazards")}
        />
        <Group
          title="Format"
          options={SP_FORMATS}
          selected={filters.formats || []}
          onToggle={toggle("formats")}
        />
        <Group
          title="Made for"
          options={SP_AUDIENCES}
          selected={filters.audiences || []}
          onToggle={toggle("audiences")}
        />
      </div>
    </aside>
  );
}