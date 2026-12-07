import React, { useState } from "react";
import { BookOpen, Lightbulb, Heart, Sparkles } from "lucide-react";
import { sanitizeHtml } from "@/lib/sanitize";
import { hasText } from "@/lib/homeUtils";
import { themeLabel, themeTags } from "@/lib/bookFilters";
import { isPrintableType } from "@/lib/bookType";

const TABS = [
  { id: "vocabulary", label: "Vocabulary", Icon: BookOpen },
  { id: "questions", label: "Thinking Questions", Icon: Lightbulb },
  { id: "parents", label: "Parents' Note", Icon: Heart },
  { id: "learn", label: "What We Learn", Icon: Sparkles },
];

// Vocabulary · Thinking Questions · Parents' Note · What We Learn. Only the tabs
// this book really has content for are offered — a tab is never shown empty, so
// no visitor ever reads a note about something still being written. Thinking
// questions fall back to the book's existing discussionQuestions, and What We
// Learn needs a lesson_learned line of its own (theme tags alone never open it).
// When every tab is empty the whole section is left out.
export default function BookInfoTabs({ book }) {
  const [selected, setSelected] = useState(null);
  if (isPrintableType(book)) return null;

  const vocabulary = (Array.isArray(book.vocabulary_words) ? book.vocabulary_words : []).filter(hasText);
  const stored = (Array.isArray(book.thinking_questions) ? book.thinking_questions : []).filter(hasText);
  const questions = stored.length ? stored : (book.discussionQuestions || []).filter(hasText);
  const parentsNote = hasText(book.parents_note) ? sanitizeHtml(book.parents_note) : "";
  const lesson = hasText(book.lesson_learned) ? book.lesson_learned : "";
  const tags = themeTags(book);

  const has = {
    vocabulary: vocabulary.length > 0,
    questions: questions.length > 0,
    parents: !!parentsNote,
    learn: !!lesson,
  };
  const available = TABS.filter((tab) => has[tab.id]);
  if (available.length === 0) return null;

  const active = available.some((tab) => tab.id === selected) ? selected : available[0].id;

  return (
    <section className="mt-14">
      <div
        role="tablist"
        aria-label="Book details"
        className="flex flex-wrap gap-2 border-b border-border pb-3"
      >
        {available.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelected(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                isActive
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
        {active === "vocabulary" && (
          <ul className="grid sm:grid-cols-2 gap-3">
            {vocabulary.map((word) => (
              <li key={word} className="flex items-start gap-2.5 text-foreground/85">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                <span className="font-semibold">{word}</span>
              </li>
            ))}
          </ul>
        )}

        {active === "questions" && (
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
        )}

        {active === "parents" && (
          <div className="rich-body max-w-3xl" dangerouslySetInnerHTML={{ __html: parentsNote }} />
        )}

        {active === "learn" && (
          <div className="max-w-3xl">
            {lesson && <p className="text-lg text-foreground/85 leading-relaxed">{lesson}</p>}
            {tags.length > 0 && (
              <p className={`${lesson ? "mt-4" : ""} text-muted-foreground`}>
                This story explores: {tags.map(themeLabel).join(" · ")}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}