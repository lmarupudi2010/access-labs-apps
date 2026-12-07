import React, { useEffect, useState } from "react";
import { BookOpen, Lightbulb, Heart, Sparkles } from "lucide-react";
import { sanitizeHtml } from "@/lib/sanitize";
import { hasText } from "@/lib/homeUtils";
import { themeLabel, themeTags } from "@/lib/bookFilters";
import { isPrintableType } from "@/lib/bookType";
import DiscussionQuiz from "@/components/books/DiscussionQuiz";

const TABS = [
  { id: "vocabulary", label: "Vocabulary", Icon: BookOpen },
  { id: "questions", label: "Thinking Questions", Icon: Lightbulb },
  { id: "parents", label: "Parents' Note", Icon: Heart },
  { id: "learn", label: "What We Learn", Icon: Sparkles },
];

// Vocabulary · Thinking Questions · Parents' Note · What We Learn. Only the tabs
// this book really has content for are offered — a tab is never shown empty, so
// no visitor ever reads a note about something still being written. Thinking
// Questions is the interactive quiz (DiscussionQuiz): the reader writes an answer
// to each prompt and can check it against the story's themes. It falls back to the
// book's existing discussionQuestions, and What We Learn needs a lesson_learned
// line of its own (theme tags alone never open it).
// When every tab is empty the whole section is left out.
export default function BookInfoTabs({ book }) {
  const [selected, setSelected] = useState(null);

  // A link from the reader's progress list arrives as #questions, so the tab
  // they came for is already open and in view.
  useEffect(() => {
    const hash = String(window.location.hash || "").replace("#", "");
    if (!TABS.some((tab) => tab.id === hash)) return;
    setSelected(hash);
    const timer = setTimeout(() => {
      document.getElementById("book-details")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 150);
    return () => clearTimeout(timer);
  }, []);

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
    <section id="book-details" className="mt-14 scroll-mt-24">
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

        {active === "questions" && <DiscussionQuiz book={book} questions={questions} />}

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