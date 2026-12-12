import React from "react";
import { AGE_BANDS } from "@/lib/ageBands";
import { FREE_PRINTABLE_COLUMNS } from "@/lib/freePrintableColumns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL = "__all__";

// Filter bar for the Free Printables grid: All, then the eight printable
// subcolumns. The list is fixed, so a story PDF cannot add a column.
export default function FreePrintablesFilters({
  activeColumn,
  onColumnChange,
  activeAge,
  onAgeChange,
  columns = FREE_PRINTABLE_COLUMNS,
}) {
  const chip = (id, label) => {
    const on = activeColumn === id;
    return (
      <button
        key={id || "all"}
        type="button"
        onClick={() => onColumnChange(id)}
        aria-pressed={on}
        className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors border ${
          on
            ? "bg-primary text-primary-foreground border-primary"
            : "bg-card text-foreground border-border hover:border-primary hover:text-primary"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label="Printable types">
        {chip("", "All")}
        {columns.map((column) => chip(column.id, column.label))}
      </div>

      <div className="mt-4 mb-8">
        <Select
          value={activeAge || ALL}
          onValueChange={(value) => onAgeChange(value === ALL ? "" : value)}
        >
          <SelectTrigger
            aria-label="Filter free printables by age"
            className="w-full sm:w-56 h-auto py-3 rounded-xl"
          >
            <SelectValue placeholder="All ages" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All ages</SelectItem>
            {AGE_BANDS.map((band) => (
              <SelectItem key={band.id} value={band.id}>
                {band.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}