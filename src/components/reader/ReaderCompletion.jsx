import React from "react";
import CompletionScreen from "@/components/reader/CompletionScreen";
import EndCard from "@/components/reader/EndCard";
import QuizPanel from "@/components/reader/QuizPanel";
import ReadingCheck from "@/components/reader/ReadingCheck";

// The end-of-book surface, in the order a child meets it: the end card, then the
// reading check — a page read out loud and three questions about the story — then
// the completion screen (with the optional AI quiz) once the check is finished or
// skipped.
export default function ReaderCompletion({
  book,
  // "story" for a picture book, "book" for a long one.
  bookNoun = "story",
  userId,
  earnedBadges,
  discussionQuestions,
  showEndCard,
  showQuiz,
  // The reader's own pages, so the check can take one of them for the read-aloud
  // sample without another request.
  pages,
  checkDone,
  voiceURI,
  onReadAgain,
  onOpenQuiz,
  onCloseQuiz,
  onContinueEndCard,
  onCheckDone,
}) {
  if (showEndCard) return <EndCard bookNoun={bookNoun} onContinue={onContinueEndCard} />;
  if (!checkDone) {
    return (
      <ReadingCheck
        book={book}
        pages={pages}
        userId={userId}
        voiceURI={voiceURI}
        onReadAgain={onReadAgain}
        onDone={onCheckDone}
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