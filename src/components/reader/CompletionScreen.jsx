import React from "react";
import { Link } from "react-router-dom";
import { Award, RotateCcw, BookOpen, Compass } from "lucide-react";

// Friendly end-of-book screen. Does not auto-close — the child picks the next
// action. Read Again restarts from page 1; the other two return to the catalog.
export default function CompletionScreen({ book, onReadAgain }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-4 animate-fade-up">
      <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-accent/20 text-accent-foreground mb-6">
        <Award className="w-12 h-12" />
      </div>
      <h2 className="text-3xl md:text-4xl font-extrabold text-foreground">
        You finished “{book?.title}”!
      </h2>
      <p className="mt-3 text-muted-foreground max-w-md">
        Wonderful reading! Want to enjoy it again or discover a brand-new
        adventure?
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onReadAgain}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          <RotateCcw className="w-5 h-5" /> Read Again
        </button>
        <Link
          to="/Catalog/Books"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
        >
          <BookOpen className="w-5 h-5" /> Return to Books
        </Link>
        <Link
          to="/Browse"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent/15 text-accent-foreground font-semibold hover:bg-accent/25 transition-colors"
        >
          <Compass className="w-5 h-5" /> Explore More Stories
        </Link>
      </div>
    </div>
  );
}