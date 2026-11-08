import React, { useEffect, useRef, useState } from "react";
import { ShieldCheck, X } from "lucide-react";

// Two two-digit factors: easy for an adult in a few taps, and well beyond a
// young child. A fresh question is drawn every time the gate opens.
function makeQuestion() {
  const a = 12 + Math.floor(Math.random() * 18); // 12–29
  const b = 12 + Math.floor(Math.random() * 18); // 12–29
  return { text: `${a} × ${b}`, answer: a * b };
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

// The full-screen adult check. It cannot be dismissed by tapping outside, and it
// keeps no record of the answer — closing it and trying again asks a new question.
export default function GrownUpGate({ open, onPass, onCancel }) {
  const [question, setQuestion] = useState(makeQuestion);
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuestion(makeQuestion());
    setValue("");
    setWrong(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
      else if (/^[0-9]$/.test(e.key)) setValue((v) => (v.length < 6 ? v + e.key : v));
      else if (e.key === "Backspace") setValue((v) => v.slice(0, -1));
      else if (e.key === "Enter") submit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!open) return null;

  const submit = () => {
    if (Number(value) === question.answer) {
      onPass();
    } else {
      setWrong(true);
      setQuestion(makeQuestion());
      setValue("");
    }
  };

  const press = (key) => {
    setWrong(false);
    setValue((v) => (v.length < 6 ? v + key : v));
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-foreground/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="grown-up-gate-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-card text-foreground border border-border soft-shadow-lg p-6">
        <div className="flex items-start justify-between gap-3">
          <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel"
            className="w-9 h-9 -mt-1 -mr-1 rounded-xl text-muted-foreground hover:bg-muted flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2 id="grown-up-gate-title" className="mt-3 font-display text-xl font-extrabold leading-snug">
          Ask a grown-up to continue
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Type the answer to this sum to carry on.
        </p>

        <div className="mt-4 rounded-2xl bg-muted/60 border border-border px-4 py-3 text-center">
          <p className="font-display text-2xl font-extrabold tracking-tight">{question.text} = ?</p>
          <p
            aria-live="polite"
            className={`mt-1 font-mono text-lg font-bold ${value ? "text-foreground" : "text-muted-foreground"}`}
          >
            {value || "–"}
          </p>
        </div>

        {wrong && (
          <p role="alert" className="mt-2 text-center text-sm font-semibold text-destructive">
            Not quite. Here is a new sum.
          </p>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2">
          {KEYS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => press(k)}
              className="h-12 rounded-xl bg-background border border-border font-bold text-lg hover:bg-muted active:bg-muted transition-colors"
            >
              {k}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setValue((v) => v.slice(0, -1))}
            aria-label="Delete last digit"
            className="h-12 rounded-xl bg-background border border-border font-bold text-lg hover:bg-muted transition-colors"
          >
            ⌫
          </button>
          <button
            type="button"
            onClick={() => press("0")}
            className="h-12 rounded-xl bg-background border border-border font-bold text-lg hover:bg-muted transition-colors"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setValue("")}
            className="h-12 rounded-xl bg-background border border-border font-semibold text-sm hover:bg-muted transition-colors"
          >
            Clear
          </button>
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={!value}
          className="mt-3 w-full h-12 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          Continue
        </button>
        <button
          ref={cancelRef}
          type="button"
          onClick={onCancel}
          className="mt-2 w-full h-11 rounded-xl border border-border font-semibold text-foreground hover:bg-muted transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}