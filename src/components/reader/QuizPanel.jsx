import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, CheckCircle2, XCircle, Award, RotateCcw, ArrowLeft, MessageCircle } from "lucide-react";
import { getActiveProfileId } from "@/lib/readerProfiles";
import { getClassroomSession } from "@/lib/classroomSession";
import { promoPassToken } from "@/lib/promoPass";
import { enqueueOfflineOp } from "@/lib/offlineQueue";
import { quizQuestionsFrom, quizScore } from "@/lib/letsTalkQuiz";

// End-of-book comprehension quiz. A book's approved Let's Talk questions come
// first: they are scored on the server through bookCheck, which never sends the
// best answer to the device. Only a book with no approved questions falls back
// to a quiz written by generateBookQuiz. A high score earns the Quiz Whiz badge,
// as before.
const NO_QUESTIONS = [];

export default function QuizPanel({ book, userId, approvedQuestions = NO_QUESTIONS, onBack }) {
  const [phase, setPhase] = useState("loading"); // loading | questions | checking | results | error
  const [quiz, setQuiz] = useState({ source: "none", questions: [] });
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const approved = quizQuestionsFrom({ approved: approvedQuestions });
    if (approved.source === "approved") {
      setQuiz(approved);
      setPhase("questions");
      return undefined;
    }
    (async () => {
      try {
        const res = await base44.functions.invoke("generateBookQuiz", { bookId: book.id });
        if (cancelled) return;
        const generated = quizQuestionsFrom({ generated: res?.data?.questions || res?.questions || [] });
        if (generated.source === "none") {
          setPhase("error");
          return;
        }
        setQuiz(generated);
        setPhase("questions");
      } catch {
        if (!cancelled) setPhase("error");
      }
    })();
    return () => { cancelled = true; };
  }, [book.id, approvedQuestions]);

  const { questions, source } = quiz;

  const awardBadge = async (score) => {
    if (!userId || questions.length === 0 || score / questions.length < 0.8) return;
    try {
      const existing = await base44.entities.Badge.filter({ userId });
      const has = (existing || []).some((b) => b.badgeType === "quiz_whiz");
      if (!has) {
        await base44.entities.Badge.create({
          userId,
          badgeType: "quiz_whiz",
          name: "Quiz Whiz",
          description: "Scored 80%+ on a book quiz!",
          iconKey: "Brain",
          earnedAt: new Date().toISOString(),
        });
      }
    } catch {}
  };

  const submitApproved = async () => {
    setPhase("checking");
    const passToken = promoPassToken();
    const checked = await Promise.all(
      questions.map(async (q, i) => {
        try {
          const res = await base44.functions.invoke("bookCheck", {
            action: "answer",
            questionId: q.id,
            selected: answers[i],
            passToken,
          });
          return { correct: res?.data?.correct === true, explanation: res?.data?.explanation || "" };
        } catch {
          return { correct: null, explanation: "" };
        }
      })
    );
    setResults(checked);
    setPhase("results");

    if (!userId) return;
    const payload = {
      bookId: book.id,
      profileId: getActiveProfileId(),
      classroomStudentId: getClassroomSession()?.studentId || null,
      answers: questions.map((q, i) => ({ questionId: q.id, selected: answers[i] })),
    };
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("offline");
      await base44.functions.invoke("bookCheck", { action: "submit", ...payload, passToken });
      setSaved(true);
    } catch {
      enqueueOfflineOp("quiz", payload);
    }
    awardBadge(quizScore(checked));
  };

  const submitGenerated = async () => {
    const checked = questions.map((q, i) => ({ correct: answers[i] === q.correctIndex, explanation: "" }));
    const correct = quizScore(checked);
    setResults(checked);
    setPhase("results");

    if (userId) {
      try {
        await base44.entities.QuizResult.create({
          userId,
          bookId: book.id,
          questions: JSON.stringify(questions.map((q, i) => ({ ...q, selectedIndex: answers[i] ?? -1 }))),
          score: correct,
          totalQuestions: questions.length,
          completedDate: new Date().toISOString().slice(0, 10),
        });
        setSaved(true);
        awardBadge(correct);
      } catch {}
    }
  };

  const submit = () => (source === "approved" ? submitApproved() : submitGenerated());
  const allAnswered = questions.every((_, i) => answers[i] != null);
  const score = quizScore(results);

  if (phase === "loading" || phase === "checking") {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
        <p className="text-muted-foreground">{phase === "checking" ? "Checking your answers…" : "Creating your quiz…"}</p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground mb-4">Couldn't create a quiz for this book right now.</p>
        <button onClick={onBack} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
      </div>
    );
  }

  if (phase === "results") {
    const pct = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
    const unchecked = results.some((result) => result.correct === null);
    return (
      <div className="text-center py-6 animate-fade-up" data-testid="quiz-results">
        <div className={`inline-flex items-center justify-center w-20 h-20 rounded-full mb-4 ${pct >= 80 ? "bg-accent/20 text-accent-foreground" : "bg-primary/10 text-primary"}`}>
          <Award className="w-10 h-10" />
        </div>
        <h3 className="text-2xl font-extrabold text-foreground">
          {unchecked ? "Thanks for answering!" : `You scored ${score} / ${questions.length}!`}
        </h3>
        <p className="mt-2 text-muted-foreground">
          {unchecked
            ? "We couldn't check every answer just now."
            : pct >= 80 ? "Amazing work — you're a Quiz Whiz!" : pct >= 50 ? "Good job! Read again and try to beat your score." : "Keep reading — you'll get it next time!"}
        </p>
        {saved && <p className="mt-1 text-xs text-muted-foreground">Saved to your progress.</p>}
        <div className="mt-6 space-y-2 max-w-md mx-auto text-left">
          {questions.map((q, i) => {
            const selected = answers[i];
            const result = results[i] || {};
            return (
              <div key={q.id} className="rounded-xl border border-border p-3 bg-card">
                <p className="text-sm font-semibold text-foreground mb-2">{q.question}</p>
                <div className="space-y-1">
                  {q.options.map((opt, oi) => {
                    // An approved question's best answer stays on the server, so
                    // only the child's own choice is marked.
                    const isBest = source === "ai" ? oi === q.correctIndex : oi === selected && result.correct === true;
                    const isMissed = oi === selected && result.correct === false;
                    return (
                      <div key={oi} className={`flex items-center gap-2 text-sm rounded-lg px-2 py-1 ${
                        isBest ? "bg-emerald-50 text-emerald-700" :
                        isMissed ? "bg-red-50 text-red-700" : "text-muted-foreground"
                      }`}>
                        {isBest ? <CheckCircle2 className="w-4 h-4 shrink-0" /> :
                         isMissed ? <XCircle className="w-4 h-4 shrink-0" /> :
                         <span className="w-4 h-4 shrink-0" />}
                        {opt}
                      </div>
                    );
                  })}
                </div>
                {result.explanation && (
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
                    <MessageCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                    {result.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button onClick={() => { setAnswers({}); setResults([]); setSaved(false); setPhase("questions"); }} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90">
            <RotateCcw className="w-4 h-4" /> Try Again
          </button>
          <button onClick={onBack} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70">
            Back to Completion
          </button>
        </div>
      </div>
    );
  }

  // questions phase
  return (
    <div className="py-4 animate-fade-up" data-testid="quiz-panel" data-source={source}>
      <h3 className="text-xl font-extrabold text-foreground text-center mb-1">
        {source === "approved" ? "Let's Talk quiz" : "Book Quiz"}
      </h3>
      <p className="text-sm text-muted-foreground text-center mb-6">Pick the best answer for each question.</p>
      <div className="space-y-4 max-w-2xl mx-auto">
        {questions.map((q, i) => (
          <div key={q.id} className="rounded-2xl border border-border bg-card p-4 soft-shadow">
            <p className="font-semibold text-foreground mb-3">
              <span className="text-primary mr-1">{i + 1}.</span> {q.question}
            </p>
            <div className="space-y-2">
              {q.options.map((opt, oi) => (
                <button
                  key={oi}
                  onClick={() => setAnswers({ ...answers, [i]: oi })}
                  aria-pressed={answers[i] === oi}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                    answers[i] === oi
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background text-muted-foreground hover:border-primary/40"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-center gap-3">
        <button onClick={onBack} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70">
          <ArrowLeft className="w-4 h-4" /> Skip
        </button>
        <button
          onClick={submit}
          disabled={!allAnswered}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          See Results
        </button>
      </div>
    </div>
  );
}
