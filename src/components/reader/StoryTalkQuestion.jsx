import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, Loader2, Sparkles, Volume2 } from "lucide-react";
import { playQuizClip, speakQuizText, stopQuizSpeech } from "@/lib/quizSpeech";

const ORDINALS = ["Option one", "Option two", "Option three", "Option four"];

// One question of the end-of-story check, on its own screen: the question and
// every choice are read aloud, the choices are big enough for a small hand, and
// an answer is never marked wrong — the story's own explanation follows instead.
export default function StoryTalkQuestion({
  question,
  index,
  total,
  onAnswer,
  onNext,
  onSkip,
  counterLabel = "Story",
}) {
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);

  const speakQuestion = useCallback(() => {
    const optionLines = (question.options || []).map((option, position) => `${ORDINALS[position]}: ${option}`);
    playQuizClip(question.audio_url, [question.question_text, ...optionLines]);
  }, [question]);

  useEffect(() => {
    speakQuestion();
    return () => stopQuizSpeech();
  }, [speakQuestion]);

  const choose = async (optionIndex) => {
    if (busy || feedback) return;
    setBusy(true);
    const result = await onAnswer(optionIndex);
    setBusy(false);
    setFeedback({ explanation: result?.explanation || "", selected: optionIndex });
    stopQuizSpeech();
    if (result?.explanation) speakQuizText([result.explanation]);
  };

  const last = index + 1 >= total;

  return (
    <div className="w-full max-w-2xl mx-auto animate-fade-up">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {Array.from({ length: total }).map((_, dot) => (
            <span
              key={dot}
              className={`h-2.5 rounded-full transition-all ${dot === index ? "w-7 bg-primary" : "w-2.5 bg-primary/25"}`}
            />
          ))}
        </div>
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {counterLabel} {index + 1} of {total}
        </p>
      </div>

      <div className="mt-4 rounded-3xl border border-border bg-card p-5 sm:p-7 soft-shadow">
        <div className="flex items-start gap-3">
          <h2 className="flex-1 text-2xl sm:text-3xl font-extrabold leading-snug text-foreground">
            {question.question_text}
          </h2>
          <button
            type="button"
            onClick={speakQuestion}
            aria-label="Read the question aloud again"
            className="shrink-0 inline-flex items-center justify-center w-12 h-12 rounded-full bg-secondary text-primary hover:bg-primary/15 transition-colors"
          >
            <Volume2 className="w-6 h-6" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {(question.options || []).map((option, optionIndex) => {
            const chosen = feedback?.selected === optionIndex;
            return (
              <button
                key={optionIndex}
                type="button"
                onClick={() => choose(optionIndex)}
                disabled={busy || Boolean(feedback)}
                className={`w-full min-h-[64px] text-left px-5 py-4 rounded-2xl border-2 text-lg font-semibold transition-all ${
                  chosen
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-secondary/40"
                } ${feedback && !chosen ? "opacity-70" : ""}`}
              >
                <span className="flex items-center gap-3">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-secondary text-sm font-extrabold text-primary shrink-0">
                    {optionIndex + 1}
                  </span>
                  <span className="flex-1">{option}</span>
                  {chosen && <Sparkles className="w-5 h-5 text-primary shrink-0" />}
                </span>
              </button>
            );
          })}
        </div>

        {busy && !feedback && (
          <p className="mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" /> Thinking about your answer…
          </p>
        )}

        {feedback && (
          <div className="mt-5 rounded-2xl border border-accent/40 bg-accent/10 p-4 animate-fade-up">
            <p className="text-sm font-bold text-accent-foreground flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Let's look at the story
            </p>
            <p className="mt-1.5 text-base leading-relaxed text-foreground">
              {feedback.explanation || "Every idea you share helps the story stay with you."}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onNext}
                className="inline-flex items-center gap-2 min-h-[56px] px-6 rounded-2xl bg-primary text-primary-foreground text-lg font-bold hover:bg-primary/90 transition-colors"
              >
                {last ? "All done" : "Next question"} <ArrowRight className="w-5 h-5" />
              </button>
              {!last && (
                <button
                  type="button"
                  onClick={onSkip}
                  className="text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  Skip these questions
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}