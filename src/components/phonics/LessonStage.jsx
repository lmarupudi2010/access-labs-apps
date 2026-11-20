import React from "react";

// The frame inside every phonics lesson, at every level: what to do, the
// letters or words being taught, one way to hear them, then the child's turn.
// A lesson always reads the same way — text, audio, practice — whichever lesson
// type it is and whichever level of the strand it belongs to.
export default function LessonStage({
  stepLabel,
  prompt,
  target,
  audio,
  practiceLabel = "Your turn",
  practice,
  footer,
}) {
  return (
    <div className="text-center">
      {stepLabel && <p className="text-sm font-semibold text-muted-foreground">{stepLabel}</p>}

      {prompt && (
        <p className="mt-2 text-lg md:text-xl font-bold text-foreground text-balance">{prompt}</p>
      )}

      {target && <div className="mt-4 flex flex-col items-center gap-4">{target}</div>}

      {audio && <div className="mt-4 flex justify-center">{audio}</div>}

      {practice && (
        <section className="mt-7 border-t border-border pt-6">
          {practiceLabel && (
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {practiceLabel}
            </h2>
          )}
          <div className={practiceLabel ? "mt-4" : ""}>{practice}</div>
        </section>
      )}

      {footer && (
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">{footer}</div>
      )}
    </div>
  );
}