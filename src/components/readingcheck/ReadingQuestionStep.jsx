import React, { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";

// One comprehension question of the reading check, on its own screen. The
// answer is never called wrong: the story's own answer follows, then the check
// moves on.
export default function ReadingQuestionStep({ question, index, total, onNext }) {
  const [selected, setSelected] = useState(null);
  const options = Array.isArray(question?.options) ? question.options : [];
  const correctIndex = Number(question?.correctIndex);
  const answerText = options[correctIndex] || "";
  const answered = selected != null;
  const correct = answered && selected === correctIndex;
  const last = index + 1 >= total;

  return (
    <div className="animate-fade-up">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {Array.from({ length: total }).map((_, dot) => (
            <span
              key={dot}
              className={`h-2.5 rounded-full transition-all ${
                dot === index ? "w-7 bg-primary" : "w-2.5 bg-primary/25"
              }`}
            />
          ))}
        </div>
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Question {index + 1} of {total}
        </p>
      </div>

      <h2 className="mt-4 font-display text-2xl font-extrabold leading-snug text-foreground">
        {question?.question}
      </h2>

      <div className="mt-5 space-y-3">
        {options.map((option, optionIndex) => {
          const chosen = selected === optionIndex;
          const isAnswer = answered && optionIndex === correctIndex;
          return (
            <button
              key={optionIndex}
              type="button"
              onClick={() => !answered && setSelected(optionIndex)}
              disabled={answered}
              className={`flex w-full min-h-[56px] items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-lg font-semibold transition-all ${
                isAnswer
                  ? "border-primary bg-primary/10 text-foreground"
                  : chosen
                    ? "border-accent bg-accent/15 text-foreground"
                    : "border-border bg-background text-foreground hover:border-primary/50"
              } ${answered && !chosen && !isAnswer ? "opacity-70" : ""}`}
            >
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-extrabold text-primary">
                {optionIndex + 1}
              </span>
              <span className="flex-1">{option}</span>
              {isAnswer && <Sparkles className="h-5 w-5 shrink-0 text-primary" />}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="mt-5 rounded-2xl border border-border bg-muted/40 p-4">
          <p className="text-sm font-semibold text-foreground">
            {correct
              ? "Yes, that's it."
              : answerText
                ? `Good try. The story says: “${answerText}”.`
                : "Good try. Talk about this one together."}
          </p>
          <button
            type="button"
            onClick={() =>
              onNext({ question: question.question, selectedIndex: selected, correctIndex })
            }
            className="mt-4 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-primary px-6 font-bold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {last ? "Finish the check" : "Next question"} <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}