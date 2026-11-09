import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Volume2 } from "lucide-react";
import { speak, stopSpeaking } from "@/lib/phonicsSpeech";

// Read it: the unit's decodable mini-book, one page at a time, read aloud with
// the word it is saying highlighted. Only words the unit allows are on the page.
export default function ReadIt({ book }) {
  const pages = book?.pages || [];
  const [index, setIndex] = useState(0);
  const [spokenWord, setSpokenWord] = useState(-1);
  const text = pages[index]?.text || "";

  const words = useMemo(() => {
    const out = [];
    const regex = /\S+/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      out.push({ word: match[0], start: match.index });
    }
    return out;
  }, [text]);

  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => setSpokenWord(-1), [index]);

  useEffect(() => {
    if (!text) return;
    speak(text, {
      rate: 0.68,
      onWord: (charIndex) => {
        let active = -1;
        words.forEach((entry, i) => {
          if (entry.start <= charIndex) active = i;
        });
        setSpokenWord(active);
      },
    });
  }, [text, words]);

  if (!pages.length) {
    return (
      <p className="text-center text-muted-foreground py-10">
        This little book is still being written. Check back soon.
      </p>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-muted-foreground">
          {book.title || "My little book"} · page {index + 1} of {pages.length}
        </p>
        <button
          type="button"
          onClick={() =>
            speak(text, {
              rate: 0.68,
              onWord: (charIndex) => {
                let active = -1;
                words.forEach((entry, i) => {
                  if (entry.start <= charIndex) active = i;
                });
                setSpokenWord(active);
              },
            })
          }
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-accent text-accent-foreground font-bold text-sm"
        >
          <Volume2 className="w-4 h-4" /> Read to me
        </button>
      </div>

      <div className="mt-4 rounded-2xl bg-background border border-border min-h-[260px] flex items-center justify-center p-6">
        <p className="text-3xl md:text-4xl leading-relaxed text-center font-semibold text-foreground">
          {words.map((entry, i) => (
            <span
              key={`${entry.start}-${i}`}
              className={
                i === spokenWord
                  ? "bg-accent/30 rounded px-0.5"
                  : "transition-colors"
              }
            >
              {entry.word}{" "}
            </span>
          ))}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          className="inline-flex items-center gap-1 min-h-[52px] px-5 rounded-2xl bg-muted font-semibold disabled:opacity-40"
        >
          <ChevronLeft className="w-5 h-5" /> Back
        </button>
        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(pages.length - 1, i + 1))}
          disabled={index === pages.length - 1}
          className="inline-flex items-center gap-1 min-h-[52px] px-5 rounded-2xl bg-primary text-primary-foreground font-semibold disabled:opacity-40"
        >
          Next page <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {index === pages.length - 1 && (
        <p className="mt-4 text-center font-bold text-primary">The end — you read it!</p>
      )}
    </div>
  );
}