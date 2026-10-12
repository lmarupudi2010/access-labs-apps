import React, { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Volume2, X } from "lucide-react";
import { pickPreferredVoice } from "@/lib/browserSpeech";

// The tap-a-word glossary card. It appears over the page when a reader taps a
// word in the story text (SpreadPage), and shows what that word means in the
// sentence it was tapped in, plus a way to hear it.
//
// The meaning is written and cached server-side by the describeWord function, so
// the card only ever asks, waits and shows — it never holds dictionary content
// itself. Hearing the word uses the device's own voice; on a device without one
// the button is simply not offered (the parent's own recording or the page
// narration remains the audio experience).
export default function WordGlossaryCard({
  word,
  context = "",
  language = "en",
  ageBand = "",
  onClose,
  onReadFromHere = null,
}) {
  const [attempt, setAttempt] = useState(0);
  const [lookup, setLookup] = useState({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setLookup({ status: "loading" });
    base44.functions
      .invoke("describeWord", { word, context, language, ageBand })
      .then((res) => {
        const data = (res && res.data) || {};
        if (cancelled) return;
        if (data.meaning) setLookup({ status: "ready", entry: data });
        else setLookup({ status: "error" });
      })
      .catch(() => {
        if (!cancelled) setLookup({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [word, context, language, ageBand, attempt]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const canHear = typeof window !== "undefined" && !!window.speechSynthesis;
  const says = useCallback((text) => {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
    if (!synth || !text) return;
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickPreferredVoice(synth.getVoices(), language);
    if (voice) utterance.voice = voice;
    utterance.lang = (voice && voice.lang) || (language === "en" ? "en-US" : language);
    utterance.rate = 0.9;
    synth.cancel();
    synth.speak(utterance);
  }, [language]);

  const entry = lookup.entry || null;

  return (
    <div
      role="dialog"
      aria-label={`What "${word}" means`}
      className="fixed z-40 bottom-24 left-3 right-3 sm:left-1/2 sm:right-auto sm:w-[26rem] sm:-translate-x-1/2 reader-floatbar rounded-2xl px-5 py-4 text-left"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="reader-display text-2xl leading-tight text-foreground">{word}</p>
          {entry && entry.part_of_speech && (
            <p className="reader-meta text-[#5C6B6A] mt-1">{entry.part_of_speech}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close word card"
          className="reader-ghost w-8 h-8 rounded-full inline-flex items-center justify-center -mr-1"
        >
          <X className="w-4 h-4" strokeWidth={2} />
        </button>
      </div>

      {lookup.status === "loading" && (
        <p className="mt-3 text-sm text-[#5C6B6A]">Looking up “{word}”…</p>
      )}

      {lookup.status === "error" && (
        <div className="mt-3">
          <p className="text-sm text-[#5C6B6A]">We couldn't look this word up right now.</p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="mt-2 text-sm font-semibold text-[#2D6A6A] underline"
          >
            Try again
          </button>
        </div>
      )}

      {entry && (
        <>
          <p className="reader-serif mt-3 text-base text-foreground">{entry.meaning}</p>
          {entry.example && (
            <div className="mt-3 flex items-start gap-2">
              <p className="reader-serif flex-1 text-sm italic text-[#5C6B6A]">{entry.example}</p>
              {canHear && (
                <button
                  type="button"
                  onClick={() => says(entry.example)}
                  aria-label="Hear the example sentence"
                  className="reader-ghost w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0"
                >
                  <Volume2 className="w-4 h-4" strokeWidth={1.8} />
                </button>
              )}
            </div>
          )}
          <div className="mt-4 flex items-center gap-4">
            {canHear && (
              <button
                type="button"
                onClick={() => says(word)}
                className="inline-flex items-center gap-2 rounded-full bg-[#2D6A6A] px-4 py-2 text-sm font-semibold text-white"
              >
                <Volume2 className="w-4 h-4" strokeWidth={1.8} /> Hear the word
              </button>
            )}
            {onReadFromHere && (
              <button
                type="button"
                onClick={onReadFromHere}
                className="text-sm font-semibold text-[#2D6A6A] underline"
              >
                Read from here
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}