import React, { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { RotateCcw } from "lucide-react";
import { themeTags } from "@/lib/bookFilters";
import { hasText } from "@/lib/homeUtils";
import { loadDiscussionAnswers, saveDiscussionAnswers } from "@/lib/discussionAnswers";
import DiscussionQuestionCard from "@/components/books/DiscussionQuestionCard";

const EMPTY = { text: "", checked: false, matched: null };

// The book's thinking questions, answered rather than only read: the reader writes
// their own answer to each one, and every answer is kept — on their own account
// when they are signed in, in this browser otherwise — so they can come back to it.
// "Check against the story" then shows the themes the book explores and what it
// teaches, so the reader can see how their thinking lines up with the story.
export default function DiscussionQuiz({ book, questions }) {
  const [userId, setUserId] = useState(null);
  const [ready, setReady] = useState(false);
  const [answers, setAnswers] = useState({});
  const touched = useRef(new Set());
  // Nothing is written until the reader has actually changed something, so
  // opening the tab never leaves an empty record behind.
  const dirty = useRef(false);

  const themes = themeTags(book);
  const lesson = hasText(book.lesson_learned) ? book.lesson_learned : "";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const user = await base44.auth.me().catch(() => null);
      if (cancelled) return;
      setUserId(user?.id || null);
      const stored = await loadDiscussionAnswers(book.id, user?.id || null).catch(() => ({}));
      if (cancelled) return;
      setAnswers((current) => {
        const merged = { ...stored };
        Object.keys(current).forEach((key) => {
          if (touched.current.has(Number(key))) merged[key] = current[key];
        });
        return merged;
      });
      setReady(true);
    })();
    return () => { cancelled = true; };
  }, [book.id]);

  useEffect(() => {
    if (!ready || !dirty.current) return;
    const timer = setTimeout(() => {
      saveDiscussionAnswers(book.id, userId, answers).catch(() => {});
    }, 700);
    return () => clearTimeout(timer);
  }, [answers, ready, userId, book.id]);

  const entry = (index) => answers[index] || EMPTY;
  const setEntry = (index, patch) => {
    touched.current.add(index);
    dirty.current = true;
    setAnswers((current) => ({ ...current, [index]: { ...(current[index] || EMPTY), ...patch } }));
  };
  const reset = () => {
    touched.current = new Set();
    dirty.current = true;
    setAnswers({});
  };

  const answered = questions.filter((_, index) => hasText(entry(index).text)).length;
  const checked = questions.filter((_, index) => entry(index).checked).length;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-foreground">Your turn to think</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {ready
              ? `${answered} of ${questions.length} answered${checked ? ` · ${checked} checked against the story` : ""}`
              : "Opening your answers…"}
          </p>
        </div>
        {(answered > 0 || checked > 0) && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="w-4 h-4" /> Start again
          </button>
        )}
      </div>

      <ol className="mt-5 space-y-4">
        {questions.map((question, index) => (
          <DiscussionQuestionCard
            key={`${index}-${question}`}
            id={book.id}
            index={index}
            question={question}
            entry={entry(index)}
            themes={themes}
            lesson={lesson}
            onChange={(patch) => setEntry(index, patch)}
          />
        ))}
      </ol>
    </div>
  );
}