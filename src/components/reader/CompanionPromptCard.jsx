import React from "react";
import { Check } from "lucide-react";

// One activity idea in the companion panel. The whole card is the tick-off
// control, so a parent can mark it done with one tap while reading.
export default function CompanionPromptCard({ icon: Icon, title, text, done, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={done}
      className={`w-full text-left rounded-2xl border p-4 transition-colors ${
        done ? "border-primary/40 bg-primary/5" : "border-border bg-card hover:bg-muted/60"
      }`}
    >
      <span className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-xl bg-accent/15 text-accent-foreground flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-foreground">{title}</span>
          <span className="block text-sm text-foreground/80 mt-1">{text}</span>
        </span>
        <span
          className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
            done ? "bg-primary border-primary text-primary-foreground" : "border-border text-transparent"
          }`}
        >
          <Check className="w-4 h-4" />
        </span>
      </span>
    </button>
  );
}