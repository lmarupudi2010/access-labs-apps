import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { PartyPopper, RotateCcw, BookOpen } from "lucide-react";
import confetti from "canvas-confetti";

// The check's ending: a celebration, never a score. The child is thanked for
// their ideas and offered another story.
export default function StoryTalkCelebration({ onReadAgain }) {
  useEffect(() => {
    try {
      confetti({
        particleCount: 110,
        spread: 85,
        origin: { y: 0.35 },
        colors: ["#E9A23B", "#2D6A6A", "#ffffff"],
      });
    } catch {
      /* confetti is a nice-to-have */
    }
  }, []);

  return (
    <div className="w-full max-w-xl mx-auto text-center py-10 animate-fade-up">
      <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-accent/20 text-accent-foreground mb-6">
        <PartyPopper className="w-12 h-12" />
      </div>
      <h2 className="text-3xl md:text-4xl font-extrabold text-foreground">Thank you for talking about the story!</h2>
      <p className="mt-3 text-muted-foreground">
        You shared your ideas, and that is the best part of reading together.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/books"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          <BookOpen className="w-5 h-5" /> Read another
        </Link>
        <button
          type="button"
          onClick={onReadAgain}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
        >
          <RotateCcw className="w-5 h-5" /> Read this one again
        </button>
      </div>
    </div>
  );
}