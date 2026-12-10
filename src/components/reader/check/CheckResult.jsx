import React, { useEffect } from "react";
import confetti from "canvas-confetti";
import { ArrowRight, Gauge, MessageCircleQuestion, RotateCcw, Sparkles } from "lucide-react";
import { accuracyNote } from "@/lib/readingCheck";

// What the reading check adds up to: how the page sounded out loud, and how well
// the story was understood. Both halves come from the check the child just did,
// and the numbers shown here are the ones the server stored.
const SAVE_LINES = {
  saving: "Saving your check…",
  saved: "Saved to your reading record.",
  queued: "Kept on this device. It goes to your reading record when you are back online.",
  guest: "A grown-up can sign in to keep this check in the reading record.",
  none: "",
};

export default function CheckResult({
  bookTitle,
  fluency,
  comprehension,
  status = "none",
  onReadAgain,
  onDone,
}) {
  useEffect(() => {
    try {
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.35 } });
    } catch {
      /* confetti is a nice-to-have */
    }
  }, []);

  const answered = comprehension?.total || 0;

  return (
    <div className="w-full max-w-xl mx-auto text-center py-10 px-4 animate-fade-up">
      <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-accent/20 text-accent-foreground">
        <Sparkles className="h-10 w-10" />
      </div>
      <h2 className="mt-5 text-3xl font-extrabold text-foreground">Reading check complete</h2>
      <p className="mt-2 text-muted-foreground">
        Well done finishing “{bookTitle}”. Here is how today's reading sounded.
      </p>

      {fluency && (
        <section className="mt-6 rounded-2xl border border-border bg-card p-5 text-left soft-shadow">
          <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Gauge className="h-4 w-4 text-primary" /> Reading out loud
          </h3>
          <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
            <p className="text-4xl font-extrabold leading-none text-foreground">
              {fluency.wpm}
              <span className="ml-2 align-bottom text-sm font-semibold text-muted-foreground">
                words a minute
              </span>
            </p>
            <p className="text-sm font-semibold text-muted-foreground">
              {fluency.correct} of {fluency.words} words read correctly in {fluency.seconds} seconds
            </p>
          </div>
          <p className="mt-3 text-sm text-foreground">{accuracyNote(fluency.accuracy)}</p>
          {fluency.page ? (
            <p className="mt-1 text-xs font-semibold text-muted-foreground">
              Page {fluency.page} is the one to read together again.
            </p>
          ) : null}
        </section>
      )}

      {answered > 0 && (
        <section className="mt-4 rounded-2xl border border-border bg-card p-5 text-left soft-shadow">
          <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <MessageCircleQuestion className="h-4 w-4 text-primary" /> Understanding the story
          </h3>
          <p className="mt-3 text-2xl font-extrabold text-foreground">
            {comprehension.correct} of {answered}
            <span className="ml-2 align-bottom text-sm font-semibold text-muted-foreground">
              answers matched the story
            </span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Every question came from the story itself, so talking about the answers is the best
            part.
          </p>
        </section>
      )}

      {SAVE_LINES[status] ? (
        <p className="mt-4 text-xs font-semibold text-muted-foreground">{SAVE_LINES[status]}</p>
      ) : null}

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onDone}
          className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-primary px-7 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          All done <ArrowRight className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onReadAgain}
          className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-muted px-6 font-semibold text-foreground transition-colors hover:bg-muted/70"
        >
          <RotateCcw className="h-5 w-5" /> Read again
        </button>
      </div>
    </div>
  );
}