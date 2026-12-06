import React from "react";
import { ChevronDown } from "lucide-react";
import { ageThemesFor } from "@/lib/bookFilters";

// Sits under the age control. Each option is one age group's theme, and the
// library keeps a book only when both that age and that theme match.
export default function AgeThemeSelect({
  id = "library-age-theme",
  value = "",
  childAge = "",
  ageBandId = "",
  onChange,
}) {
  const options = ageThemesFor({ childAge, ageBandId });
  const shown = options.some((set) => set.id === value) ? value : "";

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        Theme for this age
      </label>
      <select
        id={id}
        value={shown}
        onChange={(event) => onChange(event.target.value)}
        aria-label="Theme for this age"
        className={`appearance-none w-full pl-3.5 pr-9 py-2.5 rounded-xl border bg-card text-sm font-medium outline-none focus:border-primary cursor-pointer ${
          shown ? "border-primary text-foreground" : "border-border text-foreground"
        }`}
      >
        <option value="">All themes</option>
        {options.map((set) => (
          <option key={set.id} value={set.id}>
            {set.label}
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
