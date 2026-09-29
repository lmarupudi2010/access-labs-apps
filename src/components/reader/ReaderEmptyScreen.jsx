import React from "react";
import { ArrowLeft, BookOpen } from "lucide-react";

export default function ReaderEmptyScreen({ onExit }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center px-4 bg-background">
      <BookOpen className="w-12 h-12 text-muted-foreground/40 mb-4" strokeWidth={1.5} />
      <h1 className="text-2xl font-extrabold text-foreground">Story coming soon</h1>
      <p className="mt-2 text-muted-foreground max-w-md">
        The pages for this book aren't ready yet. Please check back soon.
      </p>
      <button
        type="button"
        onClick={onExit}
        className="mt-6 inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to book
      </button>
    </div>
  );
}