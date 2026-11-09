import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Volume2 } from "lucide-react";
import MouthShape from "@/components/phonics/MouthShape";
import { playSound, speak, stopSpeaking } from "@/lib/phonicsSpeech";

// Hear it: one sound at a time — the letter or letter group, the shape the mouth
// makes, and words that begin with it. A unit with no new spellings revisits
// words instead, so the lesson always has something to listen to.
export default function HearIt({ content, audioUrl }) {
  const cards = (content?.sounds || []).length
    ? content.sounds.map((s) => ({
        key: s.grapheme,
        big: s.grapheme,
        say: s.say || s.grapheme,
        mouth: s.mouth || "open",
        words: s.words || [],
      }))
    : (content?.words || []).map((word) => ({ key: word, big: word, say: word, mouth: null, words: [] }));

  const [index, setIndex] = useState(0);
  const card = cards[index];

  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    if (!card) return;
    playSound({ audioUrl, say: card.say });
    return () => stopSpeaking();
  }, [card, audioUrl]);

  if (!card) {
    return <p className="text-center text-muted-foreground py-10">This lesson has nothing to listen to yet.</p>;
  }

  return (
    <div className="text-center">
      <p className="text-sm font-semibold text-muted-foreground">
        {index + 1} of {cards.length}
      </p>

      <div className="mt-3 flex flex-col items-center gap-4">
        <span className="text-7xl md:text-8xl font-extrabold tracking-tight text-foreground">{card.big}</span>

        <button
          type="button"
          onClick={() => playSound({ audioUrl, say: card.say })}
          className="inline-flex items-center gap-2 min-h-[56px] px-7 rounded-2xl bg-accent text-accent-foreground font-bold text-lg hover:brightness-105 transition"
        >
          <Volume2 className="w-6 h-6" /> Hear it
        </button>

        {card.mouth ? (
          <MouthShape shape={card.mouth} />
        ) : (
          <p className="text-muted-foreground text-sm">Tap “Hear it” to listen again.</p>
        )}

        {card.words.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            {card.words.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => speak(word, { rate: 0.7 })}
                className="min-h-[48px] px-4 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
              >
                {word}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 flex items-center justify-center gap-3">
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
          onClick={() => setIndex((i) => Math.min(cards.length - 1, i + 1))}
          disabled={index === cards.length - 1}
          className="inline-flex items-center gap-1 min-h-[52px] px-5 rounded-2xl bg-primary text-primary-foreground font-semibold disabled:opacity-40"
        >
          Next <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}