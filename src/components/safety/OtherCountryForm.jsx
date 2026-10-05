import React from "react";

// Shown under the country selector when the visitor picks "Other" — their
// country isn't in the seeded table. They type the local numbers themselves and
// pick a paper size and which side of the road to look first. Everything stays
// in this browser (localStorage via useCountryContext); nothing is uploaded.
const FIELDS = [
  { key: "emergency_general", label: "Emergency (general)", placeholder: "e.g. 911" },
  { key: "emergency_police", label: "Police", placeholder: "" },
  { key: "emergency_fire", label: "Fire", placeholder: "" },
  { key: "emergency_ambulance", label: "Ambulance", placeholder: "" },
  { key: "child_helpline", label: "Child helpline (optional)", placeholder: "" },
  { key: "poison_line", label: "Poison help (optional)", placeholder: "" },
];

export default function OtherCountryForm({ overrides, onChange }) {
  const v = (key) => (overrides && overrides[key]) || "";
  return (
    <div className="mt-4 w-full rounded-2xl border border-border bg-card p-4 text-sm">
      <p className="font-bold text-foreground mb-1">Your country isn't listed yet</p>
      <p className="text-muted-foreground mb-3">
        Type your local numbers below. They stay in this browser only and fill in the
        printables for you.
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        {FIELDS.map((f) => (
          <label key={f.key} className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted-foreground">{f.label}</span>
            <input
              type="text"
              value={v(f.key)}
              onChange={(e) => onChange(f.key, e.target.value)}
              placeholder={f.placeholder}
              className="px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:border-primary outline-none"
            />
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4">
        <label className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Paper size</span>
          <select
            value={v("paperSize") || "a4"}
            onChange={(e) => onChange("paperSize", e.target.value)}
            className="px-2 py-1.5 rounded-lg border border-border bg-background text-foreground focus:border-primary outline-none"
          >
            <option value="a4">A4</option>
            <option value="letter">Letter</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Look first</span>
          <select
            value={v("trafficSide") || "right"}
            onChange={(e) => onChange("trafficSide", e.target.value)}
            className="px-2 py-1.5 rounded-lg border border-border bg-background text-foreground focus:border-primary outline-none"
          >
            <option value="right">Right</option>
            <option value="left">Left</option>
          </select>
        </label>
      </div>
    </div>
  );
}