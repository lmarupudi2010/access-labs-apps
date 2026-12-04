import React from "react";
import { SPEEDS } from "@/lib/readerSpeeds";

// Slow, Normal, Fast — the three paces the narration speaks at, one tap apart.
// It shows the pace in force and writes the same preference the settings panel
// does, so a child can change pace without opening anything.
export default function ReaderSpeedSwitch({ speed, onChange }) {
  if (!onChange) return null;
  return (
    <div
      role="group"
      aria-label="Reading speed"
      className="inline-flex items-center rounded-full border border-[#1C2B2B]/15 bg-white/60 p-0.5"
    >
      {SPEEDS.map((option) => {
        const active = speed === option.key;
        return (
          <button
            key={option.key}
            type="button"
            onClick={() => onChange(option.key)}
            aria-pressed={active}
            title={`${option.label} — ${option.sub}`}
            className={`rounded-full px-2.5 py-1 reader-meta transition-colors ${
              active ? "bg-[#A8842F] text-white" : "text-[#5C6B6A] hover:text-[#1C2B2B]"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}