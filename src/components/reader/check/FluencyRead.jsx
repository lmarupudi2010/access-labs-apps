import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Mic, Square } from "lucide-react";
import PassageWords from "@/components/reader/check/PassageWords";
import { formatClock, fluencyStats } from "@/lib/readingCheck";

// The longest a read-aloud sample is timed. Past this the page has clearly been
// put down, so the timer stops rather than counting a forgotten screen.
const LIMIT_SECONDS = 120;

// Reading out loud, on one screen: start the timer, read the page, tap Finished,
// then tap any word that was hard. The words tapped as tricky are taken off the
// count, which is how a running record is kept with a real book too.
export default function FluencyRead({ passage, onDone }) {
  const [phase, setPhase] = useState("ready"); // ready | reading | marking
  const [seconds, setSeconds] = useState(0);
  const [tricky, setTricky] = useState(() => new Set());
  const startRef = useRef(0);

  useEffect(() => {
    if (phase !== "reading") return undefined;
    const timer = window.setInterval(() => {
      const elapsed = (Date.now() - startRef.current) / 1000;
      if (elapsed >= LIMIT_SECONDS) {
        setSeconds(LIMIT_SECONDS);
        setPhase("marking");
        return;
      }
      setSeconds(elapsed);
    }, 200);
    return () => window.clearInterval(timer);
  }, [phase]);

  const start = () => {
    startRef.current = Date.now();
    setSeconds(0);
    setPhase("reading");
  };

  const finish = () => {
    const elapsed = startRef.current ? (Date.now() - startRef.current) / 1000 : 0;
    setSeconds(Math.min(LIMIT_SECONDS, Math.max(3, elapsed)));
    setPhase("marking");
  };

  const toggle = (index) =>
    setTricky((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const confirm = (missed) =>
    onDone(
      fluencyStats({
        words: passage.words,
        tricky: missed,
        seconds,
        pageNumber: passage.pageNumber,
      })
    );

  const pageLabel = passage.pageNumber ? `Page ${passage.pageNumber}` : "A page from the story";

  return (
    <div className="w-full max-w-2xl mx-auto animate-fade-up">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{pageLabel}</p>
        {phase === "reading" && (
          <p className="inline-flex items-center gap-1.5 text-sm font-bold tabular-nums text-primary">
            {formatClock(seconds)} <span className="font-medium text-muted-foreground">read</span>
          </p>
        )}
      </div>

      <div className="mt-4 rounded-3xl border border-border bg-card p-5 sm:p-7 soft-shadow">
        {phase === "ready" && (
          <div className="flex items-start gap-3">
            <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Mic className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-foreground">Read this page out loud</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Tap Start, then read the words out loud in your own voice. Tap Finished when you
                reach the end.
              </p>
            </div>
          </div>
        )}

        {phase === "reading" && (
          <div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-200"
                style={{ width: `${Math.min(100, (seconds / LIMIT_SECONDS) * 100)}%` }}
              />
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-foreground">Reading…</h2>
          </div>
        )}

        {phase === "marking" && (
          <div>
            <h2 className="text-2xl font-extrabold text-foreground">Which words were tricky?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tap any word that was hard. It is fine to have none.
            </p>
          </div>
        )}

        <div className="mt-5 rounded-2xl bg-background p-4 sm:p-5">
          <PassageWords
            tokens={passage.tokens}
            tricky={tricky}
            onToggle={toggle}
            interactive={phase === "marking"}
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {phase === "ready" && (
            <button
              type="button"
              onClick={start}
              className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-primary px-7 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Mic className="h-5 w-5" /> Start reading
            </button>
          )}
          {phase === "reading" && (
            <button
              type="button"
              onClick={finish}
              className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-primary px-7 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Square className="h-5 w-5" /> Finished
            </button>
          )}
          {phase === "marking" && (
            <>
              <button
                type="button"
                onClick={() => confirm(tricky.size)}
                className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-primary px-7 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                See my result <ArrowRight className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => confirm(0)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
              >
                <Check className="h-4 w-4" /> None were tricky
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}