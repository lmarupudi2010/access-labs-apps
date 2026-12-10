import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { base44 } from "@/api/base44Client";
import { listProfiles, pickActiveProfile } from "@/lib/readerProfiles";
import ReadingPassageStep from "./ReadingPassageStep";
import ReadingQuestionStep from "./ReadingQuestionStep";
import ReadingCheckDone from "./ReadingCheckDone";

// The reading check for one book: one page read aloud (timed, with tricky words
// marked), then the book's three to five comprehension questions. The finished
// check is saved against the child profile, and the parent dashboard reads its
// words per minute from there.
export default function ReadingCheckDialog({ book, onClose, onSaved }) {
  const [phase, setPhase] = useState("loading");
  const [profile, setProfile] = useState(null);
  const [passage, setPassage] = useState(null);
  const [reading, setReading] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);

  const load = useCallback(async () => {
    setPhase("loading");
    try {
      const profiles = await listProfiles();
      const active = pickActiveProfile(profiles);
      if (!active) {
        setPhase("no_profile");
        return;
      }
      const res = await base44.functions.invoke("readingCheck", {
        action: "start",
        bookId: book.id,
        profileId: active.id,
      });
      const data = res?.data || {};
      if (!data.available || !data.passage) {
        setPhase("unavailable");
        return;
      }
      setProfile(active);
      setPassage(data.passage);
      setPhase("read");
    } catch {
      setPhase("error");
    }
  }, [book?.id]);

  useEffect(() => {
    load();
  }, [load]);

  // The reading is done: the questions are written from this book's own text.
  const loadQuestions = async (finished) => {
    setReading(finished);
    setPhase("questions_loading");
    try {
      const res = await base44.functions.invoke("generateBookQuiz", { bookId: book.id });
      const list = (res?.data?.questions || []).filter(
        (question) => question?.question && Array.isArray(question.options) && question.options.length >= 2
      );
      if (list.length === 0) {
        setPhase("no_quiz");
        return;
      }
      setQuestions(list);
      setIndex(0);
      setAnswers([]);
      setPhase("questions");
    } catch {
      setPhase("no_quiz");
    }
  };

  const save = async (allAnswers) => {
    setPhase("saving");
    try {
      const res = await base44.functions.invoke("readingCheck", {
        action: "submit",
        bookId: book.id,
        profileId: profile?.id,
        pageNumber: passage?.pageNumber,
        words: passage?.words,
        seconds: reading?.seconds,
        trickyWords: reading?.trickyWords || [],
        answers: allAnswers,
      });
      const data = res?.data || {};
      setResult({ ...data, trickyCount: (reading?.trickyWords || []).length });
      setPhase("done");
      onSaved?.(data);
    } catch {
      setPhase("save_error");
    }
  };

  const next = (answer) => {
    const all = [...answers, answer];
    setAnswers(all);
    if (index + 1 < questions.length) setIndex(index + 1);
    else save(all);
  };

  const notice = (title, body, extra = null) => (
    <div className="py-6 text-center">
      <h2 className="font-display text-2xl font-extrabold text-foreground">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted-foreground">{body}</p>
      {extra}
      <button
        type="button"
        onClick={onClose}
        className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-muted px-6 font-semibold text-foreground transition-colors hover:bg-muted/70"
      >
        Close
      </button>
    </div>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="sr-only">Reading check for {book?.title}</DialogTitle>

        {(phase === "loading" || phase === "questions_loading" || phase === "saving") && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Loader2 className="mb-3 h-8 w-8 animate-spin text-primary" />
            <p className="font-semibold text-muted-foreground">
              {phase === "loading"
                ? "Opening your reading check…"
                : phase === "questions_loading"
                  ? "Writing your questions…"
                  : "Saving your reading…"}
            </p>
          </div>
        )}

        {phase === "no_profile" &&
          notice(
            "Choose a child first",
            "A reading check is saved to a child's reading record. Add a child profile on the dashboard, then come back to this page.",
            <Link
              to="/dashboard"
              onClick={onClose}
              className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-primary px-6 font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Go to the dashboard
            </Link>
          )}

        {phase === "unavailable" &&
          notice(
            "No reading check for this book yet",
            "This book has no page to read aloud yet. Try another story from the library."
          )}

        {phase === "error" &&
          notice(
            "Something went wrong",
            "The reading check could not open just now. Please try again.",
            <button
              type="button"
              onClick={load}
              className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-primary px-6 font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Try again
            </button>
          )}

        {phase === "read" && passage && (
          <ReadingPassageStep
            passage={passage}
            profile={profile}
            onDone={loadQuestions}
            onCancel={onClose}
          />
        )}

        {phase === "no_quiz" &&
          notice(
            "The questions aren't ready",
            "This book has no questions to ask just now. Your reading was not saved this time."
          )}

        {phase === "questions" && questions[index] && (
          <ReadingQuestionStep
            key={index}
            question={questions[index]}
            index={index}
            total={questions.length}
            onNext={next}
          />
        )}

        {phase === "save_error" &&
          notice(
            "Your reading could not be saved",
            "The check did not reach the server. Please try saving it again.",
            <button
              type="button"
              onClick={() => save(answers)}
              className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-primary px-6 font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Try again
            </button>
          )}

        {phase === "done" && <ReadingCheckDone result={result} profile={profile} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}