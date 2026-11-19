import React, { useId } from "react";

// One interface label: the English string, the wording the file already carries,
// and the field a translator types their own wording into.
export default function LabelRow({ label, value, builtIn, changed, onChange }) {
  const id = useId();

  return (
    <div
      className={`grid gap-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-center ${
        changed ? "bg-accent/10" : ""
      }`}
    >
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold text-foreground">{label}</p>
        {builtIn ? (
          <p className="mt-0.5 break-words text-xs text-muted-foreground">{builtIn}</p>
        ) : (
          <p className="mt-0.5 text-xs font-semibold text-muted-foreground">No wording in the file yet</p>
        )}
      </div>
      <div>
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          dir="auto"
          className={`w-full rounded-xl border bg-card px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            changed ? "border-primary" : "border-border"
          }`}
        />
      </div>
    </div>
  );
}