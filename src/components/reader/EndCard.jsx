import React from "react";
import { Sparkles } from "lucide-react";

// "The End" card shown at story completion before the full completion screen
// with badges and the membership upsell.
export default function EndCard({ onContinue, bookNoun = "story" }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 animate-fade-up">
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-accent/20 text-accent-foreground mb-6">
        <Sparkles className="w-10 h-10" />
      </div>
      <h1 className="text-5xl md:text-6xl font-extrabold text-foreground">The End</h1>
      <p className="mt-4 text-muted-foreground">You finished the {bookNoun}!</p>
      <button
        type="button"
        onClick={onContinue}
        className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
      >
        See your badges
      </button>
    </div>
  );
}