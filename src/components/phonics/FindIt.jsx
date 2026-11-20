import React, { useEffect, useState } from "react";
import LessonStage from "@/components/phonics/LessonStage";
import SoundButton from "@/components/phonics/SoundButton";
import { speak, stopSpeaking } from "@/lib/phonicsSpeech";

// Find it: hear the sound, then tap the picture whose word begins with it (or
// ends with it, for a sound like ck that never starts a word). A wrong tap is
// never a failure — it simply invites another look.
export default function FindIt({ content }) {
  const rounds = content?.rounds || [];
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const round = rounds[index];

  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => setPicked(null), [index]);
  useEffect(() => {
    if (round) speak(round.prompt || round.say, { rate: 0.72 });
  }, [round]);

  if (!round) {
    return <p className="text-center text-muted-foreground py-10">This lesson has no pictures yet.</p>;
  }

  const choose = (option, optionIndex) => {
    setPicked({ index: optionIndex, correct: !!option.correct });
    if (option.correct) {
      speak(option.word, { rate: 0.7 });
      window.setTimeout(() => {
        if (index + 1 < rounds.length) setIndex(index + 1);
      }, 900);
    }
  };

  return (
    <LessonStage
      stepLabel={`${index + 1} of ${rounds.length}`}
      prompt="Tap the picture you hear"
      audio={
        <SoundButton
          say={round.prompt || round.say}
          label={round.prompt || "Hear it again"}
          size="lg"
        />
      }
      practice={
        <>
          <div className="grid grid-cols-3 gap-3">
            {(round.options || []).map((option, optionIndex) => {
              const state = picked && picked.index === optionIndex ? (picked.correct ? "correct" : "wrong") : "";
              return (
                <button
                  key={`${option.word}-${optionIndex}`}
                  type="button"
                  onClick={() => choose(option, optionIndex)}
                  className={`flex flex-col items-center justify-center gap-1 min-h-[120px] rounded-2xl border-2 p-2 transition-all ${
                    state === "correct"
                      ? "border-primary bg-primary/10 scale-[1.02]"
                      : state === "wrong"
                        ? "border-destructive/40 bg-destructive/5"
                        : "border-border bg-card hover:border-primary/40"
                  }`}
                >
                  <span className="text-4xl" aria-hidden="true">
                    {option.emoji}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">{option.word}</span>
                </button>
              );
            })}
          </div>

          {picked && (
            <p
              role="status"
              aria-live="polite"
              className={`mt-5 text-lg font-bold ${picked.correct ? "text-primary" : "text-destructive"}`}
            >
              {picked.correct ? "Yes! That one." : "Not that one — listen again."}
            </p>
          )}
        </>
      }
    />
  );
}