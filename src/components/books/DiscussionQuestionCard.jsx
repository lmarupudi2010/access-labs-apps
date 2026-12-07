import React from "react";
import { Check, Sparkles, ThumbsUp } from "lucide-react";
import { themeLabel } from "@/lib/bookFilters";
import { hasText } from "@/lib/homeUtils";

// One thinking question, made interactive: the reader writes their own answer,
// then checks it against what the story explores. Nothing is scored and nothing
// is ever called wrong — the check shows the story's themes and what it teaches,
// and the reader says whether their own thinking lines up.
export default function DiscussionQuestionCard({
  id,
  index,
  question,
  entry,
  themes,
  lesson,
  onChange,
}) {
  const canCheck = themes.length > 0 || !!lesson;
  const hasAnswer = hasText(entry.text);
  const fieldId = `discussion-${id}-${index}`;

  return (
    <li className="rounded-2xl border border-border bg-background p-4 sm:p-5">
      <div className="flex gap-3">
        <span className="shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
          {index + 1}
        </span>
        <label htmlFor={fieldId} className="font-semibold text-foreground leading-relaxed">
          {question}
        </label>
      </div>

      <textarea
        id={fieldId}
        value={entry.text}
        onChange={(e) => onChange({ text: e.target.value, checked: false, matched: null })}
        rows={3}
        placeholder="Write what you think…"
        className="mt-3 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-foreground placeholder:text-muted-foreground focus:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      />

      {entry.checked && canCheck ? (
        <div className="mt-3 rounded-xl border border-accent/40 bg-accent/10 p-4">
          {themes.length > 0 && (
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-foreground/85">
              <Sparkles className="w-4 h-4 text-primary" />
              <span className="font-semibold">The story explores:</span>
              {themes.map((theme) => (
                <span
                  key={theme}
                  className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold text-foreground"
                >
                  {themeLabel(theme)}
                </span>
              ))}
            </p>
          )}
          {lesson && (
            <p className={`${themes.length ? "mt-2" : ""} text-sm text-foreground/85 leading-relaxed`}>
              <span className="font-semibold">What the story teaches: </span>
              {lesson}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...entry, matched: true })}
              aria-pressed={entry.matched === true}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                entry.matched === true
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/40"
              }`}
            >
              <ThumbsUp className="w-4 h-4" /> That fits my answer
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...entry, matched: false })}
              aria-pressed={entry.matched === false}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                entry.matched === false
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/40"
              }`}
            >
              I&rsquo;d add something
            </button>
          </div>
          {entry.matched === true && (
            <p className="mt-2 text-xs font-semibold text-primary">Good thinking. Saved with your answer.</p>
          )}
          {entry.matched === false && (
            <p className="mt-2 text-xs font-semibold text-muted-foreground">
              Read your answer again and add one more idea, then check it again.
            </p>
          )}
        </div>
      ) : canCheck ? (
        <button
          type="button"
          onClick={() => onChange({ ...entry, checked: true })}
          disabled={!hasAnswer}
          className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Check className="w-4 h-4" /> Check against the story
        </button>
      ) : null}
    </li>
  );
}