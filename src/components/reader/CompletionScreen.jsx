import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { Award, RotateCcw, BookOpen, Compass, Sparkles, Brain } from "lucide-react";
import confetti from "canvas-confetti";
import AllAccessButton from "@/components/shared/AllAccessButton";
import DiscussionQuestionsCard from "@/components/reader/DiscussionQuestionsCard";
import AgeBandSignup from "@/components/newsletter/AgeBandSignup";
import UpNextNextButton from "@/components/upnext/UpNextNextButton";

// Friendly end-of-book screen. Does not auto-close — the child picks the next
// action. When badges were earned by finishing, they're shown here with a
// confetti celebration. Read Again restarts from page 1.
export default function CompletionScreen({ book, bookNoun = "story", earnedBadges = [], discussionQuestions = [], onReadAgain, onTryQuiz }) {
  useEffect(() => {
    try {
      if (earnedBadges.length > 0) {
        confetti({
          particleCount: 100,
          spread: 80,
          origin: { y: 0.35 },
          colors: ["#E9A23B", "#2D6A6A", "#ffffff"],
        });
      } else {
        confetti({ particleCount: 45, spread: 60, origin: { y: 0.4 } });
      }
    } catch {
      /* confetti is a nice-to-have */
    }
  }, [earnedBadges.length]);

  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 animate-fade-up">
      <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-accent/20 text-accent-foreground mb-6">
        <Award className="w-12 h-12" />
      </div>
      <h2 className="text-3xl md:text-4xl font-extrabold text-foreground">
        You finished “{book?.title}”!
      </h2>
      <p className="mt-3 text-muted-foreground max-w-md">
        Wonderful reading! A completion badge has been added to your collection.
      </p>

      {earnedBadges.length > 0 && (
        <div className="mt-6 rounded-2xl border border-accent/40 bg-accent/10 p-4 max-w-md w-full">
          <p className="text-sm font-bold text-accent-foreground flex items-center justify-center gap-1.5">
            <Sparkles className="w-4 h-4" /> New badge{earnedBadges.length > 1 ? "s" : ""} earned!
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            {earnedBadges.map((b) => (
              <div key={b.id || b.type} className="flex flex-col items-center w-20">
                <div className="w-12 h-12 rounded-full bg-accent text-accent-foreground flex items-center justify-center soft-shadow border-2 border-card">
                  <Award className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold text-foreground mt-1 text-center leading-tight">
                  {b.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <DiscussionQuestionsCard questions={discussionQuestions} />

      <div className="relative z-10 mt-8 flex flex-wrap items-center justify-center gap-3">
        {/* The next story, straight from the child's own path. */}
        <UpNextNextButton currentBookId={book?.id} />
        {onTryQuiz && (
          <button
            type="button"
            onClick={onTryQuiz}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            <Brain className="w-5 h-5" /> Try a Quiz
          </button>
        )}
        <button
          type="button"
          onClick={onReadAgain}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent/15 text-accent-foreground font-semibold hover:bg-accent/25 transition-colors"
        >
          <RotateCcw className="w-5 h-5" /> Read Again
        </button>
        <Link
          to="/progress"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent/15 text-accent-foreground font-semibold hover:bg-accent/25 transition-colors"
        >
          <Award className="w-5 h-5" /> View My Badges
        </Link>
        <Link
          to="/books"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
        >
          <BookOpen className="w-5 h-5" /> Return to Books
        </Link>
        <Link
          to="/books#browse-by-age"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
        >
          <Compass className="w-5 h-5" /> Explore More
        </Link>
      </div>

      {/* The starter form sits below the actions in normal flow, so at 390px the
          next-book button is never covered by it. */}
      {book?.isFree && (
        <div className="mt-8 w-full max-w-lg text-left">
          <AgeBandSignup variant="bare" source="book-end" />
        </div>
      )}

      <div className="mt-8 rounded-2xl border border-accent/30 bg-accent/10 p-5 max-w-lg w-full">
        <p className="text-sm font-bold text-accent-foreground flex items-center justify-center gap-1.5">
          <Compass className="w-4 h-4" /> Want every {bookNoun}?
        </p>
        <p className="mt-1 text-sm text-muted-foreground text-center">
          Unlock unlimited reading and full narration for every book.
        </p>
        <div className="mt-4 flex justify-center">
          <AllAccessButton label="Get All Access" />
        </div>
      </div>
    </div>
  );
}