import React, { useCallback, useEffect, useState } from "react";
import { Volume2, Loader2, Check, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PASSAGES, suggestedLevel } from "@/config/placementCheck";
import { callProfiles } from "@/lib/readerProfiles";
import { levelLabel } from "@/lib/readingLevels";

// The placement check itself. A child reads (or hears) three short passages at
// increasing levels and picks a picture or word for each question. Nothing is
// scored on screen and the word "test" appears nowhere: the passage simply ends
// when two questions of a passage are missed, and the parent is told the level
// it suggested afterwards.
export default function PlacementCheckDialog({ profile, open, onClose, onSaved }) {
  const [stageIndex, setStageIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [missed, setMissed] = useState(0);
  const [passed, setPassed] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState(false);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    setStageIndex(0);
    setQuestionIndex(0);
    setMissed(0);
    setPassed([]);
    setResult(null);
    setError("");
    return () => stopSpeaking();
  }, [open, stopSpeaking]);

  const speak = (text) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.pitch = 1.05;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const finish = async (passedIndexes) => {
    stopSpeaking();
    const level = suggestedLevel(passedIndexes);
    setResult({ level, saving: true, saved: false });
    try {
      await callProfiles("setLevel", { profileId: profile.id, level });
      setResult({ level, saving: false, saved: true });
      onSaved?.(level);
    } catch (err) {
      setResult({ level, saving: false, saved: false });
      setError(err.message || "The level could not be saved.");
    }
  };

  const answer = (optionIndex) => {
    const passage = PASSAGES[stageIndex];
    const correct = passage.questions[questionIndex].answer === optionIndex;
    const nextMissed = missed + (correct ? 0 : 1);

    // Two missed questions on one passage is where the reading stops.
    if (nextMissed >= 2) {
      finish(passed);
      return;
    }

    if (questionIndex === 0) {
      setMissed(nextMissed);
      setQuestionIndex(1);
      return;
    }

    const nextPassed = nextMissed === 0 ? [...passed, stageIndex] : passed;
    if (stageIndex + 1 < PASSAGES.length) {
      stopSpeaking();
      setPassed(nextPassed);
      setStageIndex(stageIndex + 1);
      setQuestionIndex(0);
      setMissed(0);
    } else {
      finish(nextPassed);
    }
  };

  if (!profile) return null;

  const passage = PASSAGES[stageIndex];
  const question = passage?.questions[questionIndex];

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose?.()}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-left text-lg font-extrabold">
            {result ? "Reading level" : `Reading together with ${profile.nickname}`}
          </DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 text-center">
              <p className="text-xs font-bold uppercase tracking-wide text-primary">Suggested level</p>
              <p className="mt-1 text-2xl font-extrabold text-foreground">{levelLabel(result.level)}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                You can change this at any time.
              </p>
            </div>

            {result.saving && (
              <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Saving to {profile.nickname}'s profile…
              </p>
            )}
            {result.saved && (
              <p className="flex items-center justify-center gap-2 text-sm font-semibold text-primary">
                <Check className="h-4 w-4" /> Saved to {profile.nickname}'s profile.
              </p>
            )}
            {error && <p className="text-center text-sm font-semibold text-destructive">{error}</p>}

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Story {stageIndex + 1} of {PASSAGES.length}. Let {profile.nickname} read it, or tap play to hear it,
              then pick the answer together.
            </p>

            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-lg leading-relaxed text-foreground">{passage.text}</p>
              <button
                type="button"
                onClick={() => (speaking ? stopSpeaking() : speak(passage.text))}
                className="mt-3 inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-primary hover:border-primary/40"
              >
                <Volume2 className="h-4 w-4" />
                {speaking ? "Stop" : "Read it to me"}
              </button>
            </div>

            <div>
              <p className="text-base font-bold text-foreground">{question.prompt}</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {question.options.map((option, index) => (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => answer(index)}
                    className="flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card p-3 text-center transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {option.emoji && <span className="text-4xl leading-none">{option.emoji}</span>}
                    <span className="text-sm font-semibold text-foreground">{option.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ArrowRight className="h-3.5 w-3.5" /> Takes about three minutes.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}