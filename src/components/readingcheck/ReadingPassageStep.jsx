import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, Mic, RotateCcw, Square } from "lucide-react";

const WORD_TEST = /[A-Za-z0-9]/;

const countWords = (tokens) => tokens.filter((token) => WORD_TEST.test(token)).length;

const clock = (totalSeconds) => {
  const whole = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

// Step one of the reading check: one page of the book, read out loud. The child
// taps "Start reading", reads the page, then taps "I've finished"; any word can
// be tapped to mark it as tricky. The page is timed so the check can work out
// words per minute.
export default function ReadingPassageStep({ passage, profile, onDone, onCancel }) {
  const tokens = useMemo(
    () => String(passage?.text || "").split(/\s+/).filter(Boolean),
    [passage?.text]
  );
  const totalWords = countWords(tokens);
  const [tricky, setTricky] = useState({});
  const [startedAt, setStartedAt] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [seconds, setSeconds] = useState(null);

  useEffect(() => {
    if (!startedAt || seconds != null) return undefined;
    const timer = setInterval(() => setElapsed((Date.now() - startedAt) / 1000), 250);
    return () => clearInterval(timer);
  }, [startedAt, seconds]);

  const start = () => {
    setStartedAt(Date.now());
    setElapsed(0);
    setSeconds(null);
  };

  const finish = () => {
    const taken = Math.round((Date.now() - (startedAt || Date.now())) / 1000);
    const secondsTaken = Math.min(1800, Math.max(3, taken));
    setSeconds(secondsTaken);
    setElapsed(secondsTaken);
  };

  const reset = () => {
    setStartedAt(null);
    setSeconds(null);
    setElapsed(0);
  };

  const toggleTricky = (index) => {
    setTricky((current) => {
      const next = { ...current };
      if (next[index]) delete next[index];
      else next[index] = tokens[index];
      return next;
    });
  };

  const markedWords = Object.values(tricky);
  const reading = seconds != null;
  const wpm = reading && seconds > 0 ? Math.round(totalWords / (seconds / 60)) : 0;

  return (
    <div className="animate-fade-up">
      <p className="text-xs font-bold uppercase tracking-wide text-primary">Reading check</p>
      <h2 className="mt-1 font-display text-2xl font-extrabold text-foreground">
        {profile?.nickname ? `${profile.nickname}, read this page out loud` : "Read this page out loud"}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {passage?.pageNumber > 0 ? `Page ${passage.pageNumber}` : "A page from the book"} ·{" "}
        {totalWords} words. Tap any word you find tricky.
      </p>

      <div className="mt-4 rounded-2xl border border-border bg-muted/30 p-5">
        <p className="font-serif text-xl leading-relaxed text-foreground sm:text-2xl">
          {tokens.map((token, index) => (
            <button
              key={`${index}-${token}`}
              type="button"
              onClick={() => toggleTricky(index)}
              aria-pressed={Boolean(tricky[index])}
              className={`mr-1.5 inline rounded px-0.5 align-baseline transition-colors ${
                tricky[index]
                  ? "bg-accent/50 underline decoration-2 underline-offset-4"
                  : "hover:bg-accent/25"
              }`}
            >
              {token}
            </button>
          ))}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted-foreground">
          {markedWords.length > 0
            ? `${markedWords.length} tricky word${markedWords.length === 1 ? "" : "s"} marked`
            : "No tricky words marked yet"}
        </p>
        {startedAt && !reading && (
          <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 font-mono text-lg font-bold text-primary">
            <Mic className="h-4 w-4" /> {clock(elapsed)}
          </p>
        )}
        {reading && (
          <p className="text-sm font-semibold text-foreground">
            {totalWords} words in {clock(seconds)}
            {wpm > 0 ? ` · ${wpm} words a minute` : ""}
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        {!startedAt && (
          <button
            type="button"
            onClick={start}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Mic className="h-5 w-5" /> Start reading
          </button>
        )}
        {startedAt && !reading && (
          <button
            type="button"
            onClick={finish}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-accent px-6 text-lg font-bold text-accent-foreground transition-colors hover:bg-accent/90"
          >
            <Square className="h-5 w-5" /> I've finished
          </button>
        )}
        {reading && (
          <>
            <button
              type="button"
              onClick={() => onDone({ seconds, trickyWords: markedWords })}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Go to the questions <ArrowRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-muted px-5 font-semibold text-foreground transition-colors hover:bg-muted/70"
            >
              <RotateCcw className="h-4 w-4" /> Read again
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center justify-center rounded-2xl px-4 font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          Not now
        </button>
      </div>
    </div>
  );
}