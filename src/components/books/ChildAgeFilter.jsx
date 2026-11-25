import React from "react";
import { ChevronDown } from "lucide-react";

// The exact-age filter for the library toolbar: a parent picks the child's own
// age (5, not "3–5") and the grid keeps every book whose own age range covers
// that year, each with its live count. The choice lives in the address
// (`childAge`) like every other filter, so the view can be shared as a link.
export default function ChildAgeFilter({ value, ages, onChange }) {
  if (!ages.length) return null;
  return (
    <div className="relative">
      <label htmlFor="library-child-age" className="sr-only">
        Child's age
      </label>
      <select
        id="library-child-age"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Child's age"
        className={`appearance-none pl-3.5 pr-9 py-2.5 rounded-xl border bg-card text-sm font-medium outline-none focus:border-primary cursor-pointer ${
          value ? "border-primary text-foreground" : "border-border text-foreground"
        }`}
      >
        <option value="">Any age</option>
        {ages.map((entry) => (
          <option key={entry.age} value={String(entry.age)}>
            {`Age ${entry.age} · ${entry.count}`}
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