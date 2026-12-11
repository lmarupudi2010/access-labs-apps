import React, { useEffect, useRef, useState } from "react";
import { Sparkles, Volume2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { getActiveProfileId } from "@/lib/readerProfiles";
import { getClassroomSession } from "@/lib/classroomSession";
import { promoPassToken } from "@/lib/promoPass";
import { setQuizVoice, stopQuizSpeech } from "@/lib/quizSpeech";
import { enqueueOfflineOp } from "@/lib/offlineQueue";
import StoryTalkQuestion from "@/components/reader/StoryTalkQuestion";
import StoryTalkCelebration from "@/components/reader/StoryTalkCelebration";

// "Let's talk about the story" — the short check that follows the last page once
// a book has approved questions. Three to five questions, one per screen, each read aloud
// in the narrator voice the family chose. A child may skip at any point; a
// finished check is saved once, against the child profile that was reading.
const COUNT_WORDS = ["", "One quick question", "Two quick questions", "Three quick questions", "Four quick questions", "Five quick questions"];

export default function StoryTalkCheck({ book, questions, userId, voiceURI, onReadAgain, onSkip }) {
  const [phase, setPhase] = useState("intro"); // intro | ask | done
  const [index, setIndex] = useState(0);
  const answersRef = useRef([]);
  const savedRef = useRef(false);

  useEffect(() => {
    setQuizVoice(voiceURI);
  }, [voiceURI]);

  useEffect(() => () => stopQuizSpeech(), []);

  const answer = async (selected) => {
    const question = questions[index];
    answersRef.current = [
      ...answersRef.current.filter((entry) => entry.questionId !== question.id),
      { questionId: question.id, selected },
    ];
    try {
      const response = await base44.functions.invoke("bookCheck", {
        action: "answer",
        questionId: question.id,
        selected,
        passToken: promoPassToken(),
      });
      return response?.data || {};
    } catch {
      return { explanation: "" };
    }
  };

  const finish = () => {
    setPhase("done");
    stopQuizSpeech();
    if (savedRef.current || !userId || answersRef.current.length === 0) return;
    savedRef.current = true;
    const payload = {
      bookId: book.id,
      profileId: getActiveProfileId(),
      classroomStudentId: getClassroomSession()?.studentId || null,
      answers: answersRef.current,
    };
    // Answered with no connection: the check is kept on the device and sent to
    // the parent's dashboard once the family is back online.
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineOp("quiz", payload);
      return;
    }
    base44.functions
      .invoke("bookCheck", { action: "submit", ...payload, passToken: promoPassToken() })
      .catch(() => {
        enqueueOfflineOp("quiz", payload);
      });
  };

  const next = () => {
    stopQuizSpeech();
    if (index + 1 >= questions.length) {
      finish();
      return;
    }
    setIndex((current) => current + 1);
  };

  const skip = () => {
    stopQuizSpeech();
    onSkip();
  };

  if (phase === "intro") {
    return (
      <div className="w-full max-w-xl mx-auto text-center py-10 animate-fade-up">
        <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-primary/10 text-primary mb-6">
          <Sparkles className="w-12 h-12" />
        </div>
        <h2 className="text-3xl md:text-4xl font-extrabold text-foreground">Let's talk about the story</h2>
        <p className="mt-3 text-muted-foreground">
          {COUNT_WORDS[questions.length] || `${questions.length} quick questions`} about “{book?.title}”. Listen, then
          tap the answer you like best.
        </p>
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          <Volume2 className="w-4 h-4" /> Every question is read aloud to you.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setPhase("ask")}
            className="inline-flex items-center gap-2 min-h-[56px] px-8 rounded-2xl bg-primary text-primary-foreground text-lg font-bold hover:bg-primary/90 transition-colors"
          >
            Start
          </button>
          <button
            type="button"
            onClick={skip}
            className="inline-flex items-center min-h-[56px] px-6 rounded-2xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
          >
            Skip for now
          </button>
        </div>
      </div>
    );
  }

  if (phase === "done") {
    return <StoryTalkCelebration onReadAgain={onReadAgain} />;
  }

  const question = questions[index];

  return (
    <StoryTalkQuestion
      key={question.id}
      question={question}
      index={index}
      total={questions.length}
      onAnswer={answer}
      onNext={next}
      onSkip={skip}
    />
  );
}