import React from "react";
import { AlertCircle } from "lucide-react";

// The one thing a section says when its data did not arrive: never an empty list
// and never a zero count, which would both read as "there is nothing here".
export default function LoadError({ onRetry, className = "", noun = "section" }) {
  return (
    <div className={`rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center ${className}`}>
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-muted text-muted-foreground mb-3">
        <AlertCircle className="w-6 h-6" strokeWidth={1.6} />
      </div>
      <p className="text-foreground font-bold">This didn&rsquo;t load. Try again.</p>
      <p className="mt-1 text-sm text-muted-foreground">
        The {noun} could not be reached just now. Nothing has been removed.
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  );
}