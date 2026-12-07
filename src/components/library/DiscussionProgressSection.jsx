import React from "react";
import { Link } from "react-router-dom";
import { Lightbulb } from "lucide-react";
import useDiscussionProgress from "@/hooks/useDiscussionProgress";

// How far this reader has got through each book's thinking questions. Their
// answers are saved to their account, so this list follows them between
// devices; each row opens the book's questions to carry on.
export default function DiscussionProgressSection({ userId }) {
  const items = useDiscussionProgress(userId);
  if (!items || items.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl font-extrabold text-foreground">Thinking questions</h2>
      <p className="mt-1 text-muted-foreground">
        Your answers are saved to your account, so you can carry on where you stopped.
      </p>
      <ul className="mt-5 space-y-3">
        {items.map(({ book, answered, checked, total }) => {
          const percent = total ? Math.round((answered / total) * 100) : 0;
          return (
            <li key={book.id}>
              <Link
                to={`/books/${book.slug}#questions`}
                className="block rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold text-foreground">
                    <Lightbulb className="h-4 w-4 text-primary" />
                    {book.title}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {total ? `${answered} of ${total} answered` : `${answered} answered`}
                    {checked ? ` · ${checked} checked` : ""}
                  </span>
                </div>
                {total > 0 && (
                  <div
                    className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-valuenow={answered}
                    aria-valuemin={0}
                    aria-valuemax={total}
                    aria-label={`${book.title}: ${answered} of ${total} questions answered`}
                  >
                    <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                  </div>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}