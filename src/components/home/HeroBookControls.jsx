import React, { useEffect, useRef } from "react";
import { Pause, Play } from "lucide-react";

export default function HeroBookControls({ books, index, paused, reducedMotion = false, onToggle, onSelect }) {
  const rail = useRef(null);
  useEffect(() => {
    const node = rail.current;
    const selected = node?.children[index];
    if (selected) node.scrollLeft = selected.offsetLeft - node.offsetLeft - (node.clientWidth - selected.clientWidth) / 2;
  }, [index]);
  if (books.length < 2) return null;
  return (
    <div className="mt-2 flex min-w-0 items-center gap-2">
      {/* With reduced motion on, the carousel never advances by itself, so there
          is nothing to pause — the dots below are how it moves. */}
      {!reducedMotion && (
        <button type="button" onClick={onToggle} aria-label={paused ? "Resume book slideshow" : "Pause book slideshow"}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring">
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </button>
      )}
      <div ref={rail} className="relative flex min-w-0 flex-1 overflow-x-auto hide-scrollbar" aria-label="Choose a featured book">
        {books.map((book, i) => (
          <button key={book.id} type="button" onClick={() => onSelect(i)} aria-label={`Show ${book.title}`} aria-current={i === index ? "true" : undefined}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring">
            <span className={`h-1.5 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none ${i === index ? "w-6 bg-primary" : "w-1.5 bg-border"}`} />
          </button>
        ))}
      </div>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{index + 1} / {books.length}</span>
    </div>
  );
}