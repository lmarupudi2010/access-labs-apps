import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { countAnswers, parseAnswers } from "@/lib/discussionAnswers";

// Every book this reader has answered thinking questions for, most recently
// worked on first, with how many of that book's questions they have answered.
// The answers themselves live on the reader's own DiscussionAnswer records, so
// this is the same progress they see in the quiz, on any device.
export default function useDiscussionProgress(userId) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    if (!userId) {
      setItems([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const page = await base44.entities.DiscussionAnswer
        .filter({ userId }, { sort: "-updatedAt", limit: 50 })
        .catch(() => null);
      const rows = page?.items || (Array.isArray(page) ? page : []);
      const ids = rows.map((row) => row.bookId).filter(Boolean);
      const books = ids.length
        ? (await base44.entities.Book.filter({ id: { $in: ids } }).catch(() => [])) || []
        : [];
      const byId = new Map(books.map((book) => [book.id, book]));
      if (cancelled) return;

      setItems(
        rows
          .filter((row) => byId.has(row.bookId))
          .map((row) => {
            const book = byId.get(row.bookId);
            const stored = Array.isArray(book.thinking_questions) ? book.thinking_questions : [];
            const questions = stored.length ? stored : book.discussionQuestions || [];
            return { book, ...countAnswers(parseAnswers(row.answers), questions.length) };
          })
          // A record with nothing written in it is not progress yet.
          .filter((item) => item.answered > 0)
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return items;
}