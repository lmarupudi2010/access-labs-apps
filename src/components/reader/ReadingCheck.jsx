import React, { useEffect, useMemo, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getActiveProfileId } from "@/lib/readerProfiles";
import { getClassroomSession } from "@/lib/classroomSession";
import { promoPassToken } from "@/lib/promoPass";
import { setQuizVoice, stopQuizSpeech } from "@/lib/quizSpeech";
import { enqueueOfflineOp } from "@/lib/offlineQueue";
import { pickPassage } from "@/lib/readingCheck";
import FluencyRead from "@/components/reader/check/FluencyRead";
import CheckResult from "@/components/reader/check/CheckResult";
import StoryTalkQuestion from "@/components/reader/StoryTalkQuestion";
import { Loader2, MessageCircleQuestion, Mic, Sparkles } from "lucide-react";

// The reading check that follows every story: one page read out loud (fluency),
// then three questions about what was read (comprehension). The questions are
// the book's approved ones, or three written from its own text the first time any
// reader reaches the end. The finished check is saved once, against the child
// profile that was reading, and shows up on the parent dashboard.
export default function ReadingCheck({ book, pages, userId, voiceURI, onReadAgain, onDone }) {
  const [step, setStep] = useState("intro"); // intro | read | questions | result
  const [questions, setQuestions] = useState(null); // null = still loading
  const [index, setIndex] = useState(0);
  const [fluency, setFluency] = useState(null);
  const [saveStatus, setSaveStatus] = useState("none"); // none | saving | saved | queued | guest
  const answersRef = useRef([]);
  const savedRef = useRef(false);
  const passage = useMemo(() => pickPassage(pages), [pages]);

  useEffect(() => {
    setQuizVoice(voiceURI);
  }, [voiceURI]);

  useEffect(() => () => stopQuizSpeech(), []);

  // The questions are fetched while the child is still reading the page, so the
  // read-aloud half is never waiting on the network.
  useEffect(() => {
    let alive = true;
    base44.functions
      .invoke("bookCheck", { action: "questions", bookId: book.id, passToken: promoPassToken() })
      .then((response) => {
        if (alive) setQuestions(response?.data?.questions || []);
      })
      .catch(async () => {
        // Offline: use the questions saved with the downloaded copy.
        try {
          const { getOfflineQuestions } = await import("@/lib/offlineLibrary");
          const stored = await getOfflineQuestions(book.id);
          if (alive) setQuestions(stored || []);
        } catch {
          if (alive) setQuestions([]);
        }
      });
    return () => {
      alive = false;
    };
  }, [book.id]);

  const save = (answers, fluencyValue) => {
    // A check with neither a read-aloud result nor an answer has nothing to keep.
    if (savedRef.current) return;
    if ((!answers || answers.length === 0) && !fluencyValue) return;
    savedRef.current = true;
    if (!userId) {
      setSaveStatus("guest");
      return;
    }
    const payload = {
      bookId: book.id,
      profileId: getActiveProfileId(),
      classroomStudentId: getClassroomSession()?.studentId || null,
      answers,
      fluency: fluencyValue,
    };
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineOp("quiz", payload);
      setSaveStatus("queued");
      return;
    }
    setSaveStatus("saving");
    base44.functions
      .invoke("bookCheck", { action: "submit", ...payload, passToken: promoPassToken() })
      .then(() => setSaveStatus("saved"))
      .catch(() => {
        enqueueOfflineOp("quiz", payload);
        setSaveStatus("queued");
      });
  };

  const finish = (answers = answersRef.current, fluencyValue = fluency) => {
    stopQuizSpeech();
    setStep("result");
    save(answers, fluencyValue);
  };

  const afterRead = (result) => {
    setFluency(result);
    if (!questions || questions.length === 0) finish([], result);
    else setStep("questions");
  };

  // A book whose questions came back empty after the read-aloud half: the check
  // still finishes, with the fluency it measured.
  useEffect(() => {
    if (step === "questions" && questions !== null && questions.length === 0) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, questions]);

  const answer = async (selected) => {
    const question = questions[index];
    answersRef.current = [
      ...answersRef.current.filter((entry) => entry.questionId !== question.id),
      { questionId: question.id, selected },
    ];
    try {
      const response = await base44.functions.invoke("bookCheck", {
        action: "answer",
        questionId: question.id,
        selected,
        passToken: promoPassToken(),
      });
      const data = response?.data || {};
      answersRef.current = answersRef.current.map((entry) =>
        entry.questionId === question.id ? { ...entry, correct: Boolean(data.correct) } : entry
      );
      return data;
    } catch {
      return { explanation: "" };
    }
  };

  const next = () => {
    stopQuizSpeech();
    if (index + 1 >= questions.length) {
      finish();
      return;
    }
    setIndex((current) => current + 1);
  };

  const skip = () => {
    stopQuizSpeech();
    onDone();
  };

  if (step === "read" && passage) {
    return <FluencyRead passage={passage} onDone={afterRead} />;
  }

  if (step === "questions") {
    if (questions === null) {
      return (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="mt-3 text-muted-foreground">Getting the story questions…</p>
        </div>
      );
    }
    if (questions.length === 0) {
      // Nothing to ask after all: the effect above closes the check, and the
      // read-aloud half still counts.
      return (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="mt-3 text-muted-foreground">Finishing your check…</p>
        </div>
      );
    }
    const question = questions[index];
    return (
      <StoryTalkQuestion
        key={question.id}
        question={question}
        index={index}
        total={questions.length}
        counterLabel="Question"
        onAnswer={answer}
        onNext={next}
        onSkip={() => finish()}
      />
    );
  }

  if (step === "result") {
    const answered = answersRef.current.length;
    return (
      <CheckResult
        bookTitle={book?.title}
        fluency={fluency}
        comprehension={
          answered > 0
            ? { correct: answersRef.current.filter((entry) => entry.correct).length, total: answered }
            : null
        }
        status={saveStatus}
        onReadAgain={onReadAgain}
        onDone={onDone}
      />
    );
  }

  const hasQuestions = questions === null || questions.length > 0;

  return (
    <div className="w-full max-w-xl mx-auto text-center py-10 px-4 animate-fade-up">
      <div className="inline-flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Sparkles className="h-12 w-12" />
      </div>
      <h2 className="mt-6 text-3xl font-extrabold text-foreground md:text-4xl">Reading check</h2>
      <p className="mt-3 text-muted-foreground">
        Two quick things now that you have finished “{book?.title}”.
      </p>

      <div className="mt-7 space-y-3 text-left">
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary">
            1
          </span>
          <div>
            <p className="flex items-center gap-1.5 font-bold text-foreground">
              <Mic className="h-4 w-4 text-primary" /> Read a page out loud
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {passage
                ? "One page from the story, timed, so a grown-up can see how reading is coming along."
                : "No page to read aloud in this copy of the book."}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary">
            2
          </span>
          <div>
            <p className="flex items-center gap-1.5 font-bold text-foreground">
              <MessageCircleQuestion className="h-4 w-4 text-primary" /> Three story questions
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {hasQuestions
                ? "Three questions about what happened, each read aloud to you."
                : "The story questions are not ready for this book yet."}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (passage) setStep("read");
            else if (hasQuestions) setStep("questions");
            else finish([]);
          }}
          className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-primary px-8 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Start the check
        </button>
        <button
          type="button"
          onClick={skip}
          className="inline-flex min-h-[56px] items-center rounded-2xl bg-muted px-6 font-semibold text-foreground transition-colors hover:bg-muted/70"
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}