import React, { useState } from "react";
import { BookOpen, Lightbulb, Heart, Sparkles } from "lucide-react";
import { sanitizeHtml } from "@/lib/sanitize";
import { hasText } from "@/lib/homeUtils";
import { themeLabel, themeTags } from "@/lib/bookFilters";

const TABS = [
  { id: "vocabulary", label: "Vocabulary", Icon: BookOpen },
  { id: "questions", label: "Thinking Questions", Icon: Lightbulb },
  { id: "parents", label: "Parents' Note", Icon: Heart },
  { id: "learn", label: "What We Learn", Icon: Sparkles },
];

function Empty({ children }) {
  return <p className="text-muted-foreground">{children}</p>;
}

// Vocabulary · Thinking Questions · Parents' Note · What We Learn. Thinking
// questions fall back to the book's existing discussionQuestions, so every
// title has real content in that tab.
export default function BookInfoTabs({ book }) {
  const [active, setActive] = useState("vocabulary");

  const vocabulary = (Array.isArray(book.vocabulary_words) ? book.vocabulary_words : []).filter(hasText);
  const stored = (Array.isArray(book.thinking_questions) ? book.thinking_questions : []).filter(hasText);
  const questions = stored.length ? stored : (book.discussionQuestions || []).filter(hasText);
  const parentsNote = hasText(book.parents_note) ? sanitizeHtml(book.parents_note) : "";
  const lesson = hasText(book.lesson_learned) ? book.lesson_learned : "";
  const tags = themeTags(book);

  return (
    <section className="mt-14">
      <div
        role="tablist"
        aria-label="Book details"
        className="flex flex-wrap gap-2 border-b border-border pb-3"
      >
        {TABS.map(({ id, label, Icon }) => {
          const selected = active === id;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                selected
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-foreground/80 hover:border-primary/40"
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="mt-6 rounded-2xl border border-border bg-card p-6 md:p-8 soft-shadow">
        {active === "vocabulary" &&
          (vocabulary.length > 0 ? (
            <ul className="grid sm:grid-cols-2 gap-3">
              {vocabulary.map((word) => (
                <li key={word} className="flex items-start gap-2.5 text-foreground/85">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                  <span className="font-semibold">{word}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Vocabulary words for this title are on the way.</Empty>
          ))}

        {active === "questions" &&
          (questions.length > 0 ? (
            <ol className="space-y-4">
              {questions.map((q, i) => (
                <li key={i} className="flex gap-3 text-foreground/85 leading-relaxed">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span>{q}</span>
                </li>
              ))}
            </ol>
          ) : (
            <Empty>Thinking questions for this title are on the way.</Empty>
          ))}

        {active === "parents" &&
          (parentsNote ? (
            <div className="rich-body max-w-3xl" dangerouslySetInnerHTML={{ __html: parentsNote }} />
          ) : (
            <Empty>A note for parents is on the way.</Empty>
          ))}

        {active === "learn" &&
          (lesson || tags.length > 0 ? (
            <div className="max-w-3xl">
              {lesson && <p className="text-lg text-foreground/85 leading-relaxed">{lesson}</p>}
              {tags.length > 0 && (
                <p className={`${lesson ? "mt-4" : ""} text-muted-foreground`}>
                  This story explores: {tags.map(themeLabel).join(" · ")}
                </p>
              )}
            </div>
          ) : (
            <Empty>We&rsquo;re still writing up what this story teaches.</Empty>
          ))}
      </div>
    </section>
  );
}