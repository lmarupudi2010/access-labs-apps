import React, { useState } from "react";
import { Star } from "lucide-react";

export function StarDisplay({ value = 0, className = "" }) {
  return (
    <div className={`flex items-center gap-0.5 ${className}`} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-4 h-4 ${i <= Math.round(value) ? "fill-accent text-accent" : "text-muted-foreground/30"}`}
        />
      ))}
    </div>
  );
}

export function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          onMouseEnter={() => setHover(i)}
          onClick={() => onChange(i)}
          className="p-0.5"
          aria-label={`${i} star${i > 1 ? "s" : ""}`}
        >
          <Star
            className={`w-7 h-7 transition-colors ${(hover || value) >= i ? "fill-accent text-accent" : "text-muted-foreground/40"}`}
          />
        </button>
      ))}
    </div>
  );
}