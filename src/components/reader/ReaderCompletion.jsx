import React from "react";
import CompletionScreen from "@/components/reader/CompletionScreen";
import EndCard from "@/components/reader/EndCard";
import QuizPanel from "@/components/reader/QuizPanel";
import StoryTalkCheck from "@/components/reader/StoryTalkCheck";

// The end-of-book surface, in the order a child meets it: the end card, then the
// book's own approved story check, then the completion screen (with the optional
// AI quiz) once the check is finished or skipped.
export default function ReaderCompletion({
  book,
  // "story" for a picture book, "book" for a long one.
  bookNoun = "story",
  userId,
  earnedBadges,
  discussionQuestions,
  showEndCard,
  showQuiz,
  checkQuestions,
  checkDone,
  voiceURI,
  onReadAgain,
  onOpenQuiz,
  onCloseQuiz,
  onContinueEndCard,
  onCheckDone,
}) {
  if (showEndCard) return <EndCard bookNoun={bookNoun} onContinue={onContinueEndCard} />;
  if (Array.isArray(checkQuestions) && checkQuestions.length > 0 && !checkDone) {
    return (
      <StoryTalkCheck
        book={book}
        questions={checkQuestions}
        userId={userId}
        voiceURI={voiceURI}
        onReadAgain={onReadAgain}
        onSkip={onCheckDone}
      />
    );
  }
  if (showQuiz) return <QuizPanel book={book} userId={userId} onBack={onCloseQuiz} />;
  return (
    <CompletionScreen
      book={book}
      bookNoun={bookNoun}
      earnedBadges={earnedBadges}
      discussionQuestions={discussionQuestions}
      onReadAgain={onReadAgain}
      onTryQuiz={onOpenQuiz}
    />
  );
}