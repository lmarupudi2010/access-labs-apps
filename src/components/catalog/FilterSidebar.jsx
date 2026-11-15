import React from "react";
import { categoryLabel } from "@/lib/categoryLabels";

export const PRICE_BANDS = [
  { id: "free", label: "Free", match: (p, free) => free || p === 0 },
  { id: "u10", label: "Under $10", match: (p) => p > 0 && p < 10 },
  { id: "10-25", label: "$10 – $25", match: (p) => p >= 10 && p <= 25 },
  { id: "25+", label: "$25+", match: (p) => p > 25 },
];

export const APP_BANDS = [
  { id: "free", label: "Free", match: (p, free) => free || p === 0 },
  { id: "u500", label: "Under ₹500", match: (p) => p > 0 && p < 500 },
  { id: "500-1000", label: "₹500 – ₹1000", match: (p) => p >= 500 && p <= 1000 },
  { id: "1000+", label: "Over ₹1000", match: (p) => p > 1000 },
];

// App cards show one currency (₹ in India, $ elsewhere), so the price filter offers the
// bands of that same currency and reads the same stored price the card displays.
export const APP_BANDS_USD = [
  { id: "free", label: "Free", match: (p, free) => free || p === 0 },
  { id: "u5", label: "Under $5", match: (p) => p > 0 && p < 5 },
  { id: "5-10", label: "$5 – $10", match: (p) => p >= 5 && p <= 10 },
  { id: "10+", label: "Over $10", match: (p) => p > 10 },
];

export const DIGITAL_BANDS = [
  { id: "free", label: "Free", match: (p, free) => free || p === 0 },
  { id: "paid", label: "Paid", match: (p, free) => !free },
];

export function bandMatches(bandId, price, free) {
  if (price == null) return false;
  if (bandId === "free") return free || price === 0;
  if (bandId === "u10") return price > 0 && price < 10;
  if (bandId === "10-25") return price >= 10 && price <= 25;
  if (bandId === "25+") return price > 25;
  return false;
}

export default function FilterSidebar({
  valueFilters,
  selectedValues,
  onToggleValue,
  priceBands,
  onToggleBand,
  onClearAll,
  hasActive,
  showPrice = true,
  bandOptions = PRICE_BANDS,
}) {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-foreground">Filters</h3>
        {hasActive && (
          <button onClick={onClearAll} className="text-sm font-semibold text-primary hover:text-accent">
            Clear all
          </button>
        )}
      </div>

      {showPrice && (
        <div>
          <h4 className="text-sm font-semibold text-foreground mb-3">Price</h4>
          <div className="space-y-2.5">
            {bandOptions.map((b) => (
              <label key={b.id} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={priceBands.includes(b.id)}
                  onChange={() => onToggleBand(b.id)}
                  className="w-4 h-4 rounded accent-[hsl(var(--primary))]"
                />
                <span className="text-sm text-foreground/80">{b.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {valueFilters.map((f) => (
        <div key={f.key}>
          <h4 className="text-sm font-semibold text-foreground mb-3">{f.label}</h4>
          <div className="space-y-2.5">
            {f.options.length === 0 && <p className="text-sm text-muted-foreground/50">No options</p>}
            {f.options.map((opt) => {
              // A value the catalogue does not hold yet can be seen, not chosen.
              const comingSoon = (f.disabled || []).includes(opt);
              return (
                <label
                  key={opt}
                  className={`flex items-center gap-2.5 ${comingSoon ? "cursor-default" : "cursor-pointer"}`}
                >
                  <input
                    type="checkbox"
                    checked={(selectedValues[f.key] || []).includes(opt)}
                    onChange={() => onToggleValue(f.key, opt)}
                    disabled={comingSoon}
                    className="w-4 h-4 rounded accent-[hsl(var(--primary))]"
                  />
                  <span className={`text-sm ${comingSoon ? "text-muted-foreground/60" : "text-foreground/80"}`}>
                    {f.labelFor ? f.labelFor(opt) : categoryLabel(opt)}
                    {comingSoon && " — coming soon"}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}