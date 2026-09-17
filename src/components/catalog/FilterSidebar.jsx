import React from "react";

export const PRICE_BANDS = [
  { id: "free", label: "Free" },
  { id: "u10", label: "Under $10" },
  { id: "10-25", label: "$10 – $25" },
  { id: "25+", label: "$25+" },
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
            {PRICE_BANDS.map((b) => (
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
            {f.options.map((opt) => (
              <label key={opt} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={(selectedValues[f.key] || []).includes(opt)}
                  onChange={() => onToggleValue(f.key, opt)}
                  className="w-4 h-4 rounded accent-[hsl(var(--primary))]"
                />
                <span className="text-sm text-foreground/80">{opt}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}