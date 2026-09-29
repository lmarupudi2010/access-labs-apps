import React from "react";
import CompletionScreen from "@/components/reader/CompletionScreen";
import EndCard from "@/components/reader/EndCard";
import QuizPanel from "@/components/reader/QuizPanel";

// The end-of-book surface: the end card, the quiz, or the completion screen.
export default function ReaderCompletion({
  book,
  userId,
  earnedBadges,
  discussionQuestions,
  showEndCard,
  showQuiz,
  onReadAgain,
  onOpenQuiz,
  onCloseQuiz,
  onContinueEndCard,
}) {
  if (showEndCard) return <EndCard onContinue={onContinueEndCard} />;
  if (showQuiz) return <QuizPanel book={book} userId={userId} onBack={onCloseQuiz} />;
  return (
    <CompletionScreen
      book={book}
      earnedBadges={earnedBadges}
      discussionQuestions={discussionQuestions}
      onReadAgain={onReadAgain}
      onTryQuiz={onOpenQuiz}
    />
  );
}