import React from "react";
import { categoryLabel } from "@/lib/categoryLabels";
import { AGE_BANDS } from "@/lib/ageBands";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL = "__all__";

// Filter bar for the Free Printables grid: one row of category chips (All plus
// every category that actually has sheets) and an age dropdown in the site's
// own bands.
export default function FreePrintablesFilters({
  categories,
  activeCategory,
  onCategoryChange,
  activeAge,
  onAgeChange,
}) {
  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onCategoryChange("")}
          className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors border ${
            activeCategory === ""
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card text-foreground border-border hover:border-primary hover:text-primary"
          }`}
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => onCategoryChange(category)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors border ${
              activeCategory === category
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-foreground border-border hover:border-primary hover:text-primary"
            }`}
          >
            {categoryLabel(category)}
          </button>
        ))}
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