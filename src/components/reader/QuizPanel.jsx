import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, CheckCircle2, XCircle, Award, RotateCcw, ArrowLeft } from "lucide-react";

// Self-contained end-of-book comprehension quiz. Calls generateBookQuiz,
// shows questions, scores answers, saves a QuizResult, and awards a badge
// for high scores — consistent with the existing badge system.
export default function QuizPanel({ book, userId, onBack }) {
  const [phase, setPhase] = useState("loading"); // loading | questions | results | error
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(0);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke("generateBookQuiz", { bookId: book.id });
        if (cancelled) return;
        const qs = res?.data?.questions || res?.questions || [];
        if (qs.length === 0) {
          setPhase("error");
          return;
        }
        setQuestions(qs);
        setPhase("questions");
      } catch {
        if (!cancelled) setPhase("error");
      }
    })();
    return () => { cancelled = true; };
  }, [book.id]);

  const submit = async () => {
    let correct = 0;
    const tagged = questions.map((q, i) => {
      const selected = answers[i];
      const isCorrect = selected === q.correctIndex;
      if (isCorrect) correct++;
      return { ...q, selectedIndex: selected ?? -1 };
    });
    setScore(correct);
    setPhase("results");

    // Save QuizResult
    if (userId) {
      try {
        await base44.entities.QuizResult.create({
          userId,
          bookId: book.id,
          questions: JSON.stringify(tagged),
          score: correct,
          totalQuestions: questions.length,
          completedDate: new Date().toISOString().slice(0, 10),
        });
        setSaved(true);
        // Award "Quiz Whiz" badge for 80%+ score
        if (correct / questions.length >= 0.8) {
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
        }
      } catch {}
    }
  };

  const allAnswered = questions.every((_, i) => answers[i] != null);

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
        <p className="text-muted-foreground">Creating your quiz…</p>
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
    return (
      <div className="text-center py-6 animate-fade-up">
        <div className={`inline-flex items-center justify-center w-20 h-20 rounded-full mb-4 ${pct >= 80 ? "bg-accent/20 text-accent-foreground" : "bg-primary/10 text-primary"}`}>
          <Award className="w-10 h-10" />
        </div>
        <h3 className="text-2xl font-extrabold text-foreground">You scored {score} / {questions.length}!</h3>
        <p className="mt-2 text-muted-foreground">
          {pct >= 80 ? "Amazing work — you're a Quiz Whiz!" : pct >= 50 ? "Good job! Read again and try to beat your score." : "Keep reading — you'll get it next time!"}
        </p>
        {saved && <p className="mt-1 text-xs text-muted-foreground">Saved to your progress.</p>}
        <div className="mt-6 space-y-2 max-w-md mx-auto text-left">
          {questions.map((q, i) => {
            const selected = answers[i];
            const correct = q.correctIndex;
            return (
              <div key={i} className="rounded-xl border border-border p-3 bg-card">
                <p className="text-sm font-semibold text-foreground mb-2">{q.question}</p>
                <div className="space-y-1">
                  {q.options.map((opt, oi) => (
                    <div key={oi} className={`flex items-center gap-2 text-sm rounded-lg px-2 py-1 ${
                      oi === correct ? "bg-emerald-50 text-emerald-700" :
                      oi === selected ? "bg-red-50 text-red-700" : "text-muted-foreground"
                    }`}>
                      {oi === correct ? <CheckCircle2 className="w-4 h-4 shrink-0" /> :
                       oi === selected ? <XCircle className="w-4 h-4 shrink-0" /> :
                       <span className="w-4 h-4 shrink-0" />}
                      {opt}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button onClick={() => { setAnswers({}); setPhase("questions"); }} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90">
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
    <div className="py-4 animate-fade-up">
      <h3 className="text-xl font-extrabold text-foreground text-center mb-1">Book Quiz</h3>
      <p className="text-sm text-muted-foreground text-center mb-6">Pick the best answer for each question.</p>
      <div className="space-y-4 max-w-2xl mx-auto">
        {questions.map((q, i) => (
          <div key={i} className="rounded-2xl border border-border bg-card p-4 soft-shadow">
            <p className="font-semibold text-foreground mb-3">
              <span className="text-primary mr-1">{i + 1}.</span> {q.question}
            </p>
            <div className="space-y-2">
              {q.options.map((opt, oi) => (
                <button
                  key={oi}
                  onClick={() => setAnswers({ ...answers, [i]: oi })}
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