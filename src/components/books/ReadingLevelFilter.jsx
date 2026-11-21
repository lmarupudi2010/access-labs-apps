import React from "react";
import { ChevronDown } from "lucide-react";

// Quick reading-level filter for the library toolbar: one choice picks a level
// band, writing the same `level` value the sidebar writes, so the two stay in
// step and the view is still shareable as a link. Only the bands the shelf
// really holds are offered, each with its live count, so picking one never
// empties the grid.
export default function ReadingLevelFilter({ value, bands, onChange }) {
  if (!bands.length) return null;
  return (
    <div className="relative">
      <label htmlFor="library-level" className="sr-only">
        Reading level
      </label>
      <select
        id="library-level"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Reading level"
        className={`appearance-none pl-3.5 pr-9 py-2.5 rounded-xl border bg-card text-sm font-medium outline-none focus:border-primary cursor-pointer ${
          value ? "border-primary text-foreground" : "border-border text-foreground"
        }`}
      >
        <option value="">All reading levels</option>
        {bands.map((band) => (
          <option key={band.id} value={band.id}>
            {`${band.name} (${band.min}–${band.max}) · ${band.count}`}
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