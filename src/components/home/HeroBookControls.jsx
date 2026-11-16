import React, { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

// Past this many slides the per-slide dots stop being readable, so they give way
// to one progress indicator with arrows instead of shrinking to specks.
const MAX_DOTS = 12;

const ROUND =
  "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring";
const DOT =
  "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring";

export default function HeroBookControls({ books, index, paused, reducedMotion = false, onToggle, onSelect }) {
  const rail = useRef(null);
  const count = books.length;
  const compact = count > MAX_DOTS;

  useEffect(() => {
    if (compact) return;
    const node = rail.current;
    const selected = node?.children[index];
    if (selected) node.scrollLeft = selected.offsetLeft - node.offsetLeft - (node.clientWidth - selected.clientWidth) / 2;
  }, [index, compact]);

  if (count < 2) return null;

  // Wraps at either end, so the arrows work in both directions from any slide.
  const step = (direction) => onSelect((index + direction + count) % count);

  // With reduced motion on, the carousel never advances by itself, so there is
  // nothing to pause.
  const pauseButton = !reducedMotion && (
    <button type="button" onClick={onToggle} aria-label={paused ? "Resume book slideshow" : "Pause book slideshow"} className={ROUND}>
      {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
    </button>
  );

  if (compact) {
    return (
      <div className="mt-2 flex min-w-0 items-center gap-2">
        {pauseButton}
        <button type="button" onClick={() => step(-1)} aria-label="Previous cover" className={ROUND}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div
          className="flex min-w-0 flex-1 items-center gap-3"
          role="progressbar"
          aria-label="Featured book progress"
          aria-valuemin={1}
          aria-valuemax={count}
          aria-valuenow={index + 1}
          aria-valuetext={`${books[index]?.title || "Cover"} (${index + 1} of ${count})`}
        >
          <span className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-border">
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${((index + 1) / count) * 100}%` }}
            />
          </span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{index + 1} / {count}</span>
        </div>
        <button type="button" onClick={() => step(1)} aria-label="Next cover" className={ROUND}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 flex min-w-0 items-center gap-2">
      {pauseButton}
      <div ref={rail} className="relative flex min-w-0 flex-1 overflow-x-auto hide-scrollbar" aria-label="Choose a featured book">
        {books.map((book, i) => (
          <button key={book.id} type="button" onClick={() => onSelect(i)} aria-label={`Show ${book.title}`} aria-current={i === index ? "true" : undefined} className={DOT}>
            <span className={`h-1.5 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none ${i === index ? "w-6 bg-primary" : "w-1.5 bg-border"}`} />
          </button>
        ))}
      </div>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{index + 1} / {count}</span>
    </div>
  );
}