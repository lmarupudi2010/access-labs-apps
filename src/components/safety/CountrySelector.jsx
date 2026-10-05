import React from "react";
import { Globe } from "lucide-react";

// Visible country selector for the safety section header and the fill-in tools.
// `options` is a list of { code, label }. The chosen code is remembered by the
// parent (localStorage via useCountryContext) — nothing is sent anywhere.
export default function CountrySelector({ value, onChange, options, id = "country-select", className = "" }) {
  return (
    <label className={`inline-flex items-center gap-2 ${className}`} htmlFor={id}>
      <Globe className="w-4 h-4 text-primary shrink-0" />
      <span className="sr-only">Your country</span>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-3 py-2 rounded-xl border border-border bg-card text-sm font-semibold text-foreground focus:border-primary outline-none max-w-[12rem]"
      >
        {options.map((o) => (
          <option key={o.code} value={o.code}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}