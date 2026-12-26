import React from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { authorCreditName } from "@/lib/authors";
import { displayTitle } from "@/lib/displayTitle";

// One started book on the My Library shelf: cover, title, author, age range, how
// far the reader got, and the way back into the reader at that page.
export default function MyLibraryRow({ book, progress }) {
  const total = Number(progress.total_pages) || Number(book.pageCount) || 0;
  const rawPage = Number(progress.last_page) || 1;
  const page = total > 0 ? Math.min(rawPage, total) : rawPage;
  const percent =
    total > 0
      ? Math.min(100, Math.round((page / total) * 100))
      : Math.min(100, Math.max(0, Number(progress.percent) || 0));
  const finished = percent >= 100 || progress.completed === true;

  return (
    <li className="rounded-2xl border border-border bg-card p-4 soft-shadow">
      <div className="flex gap-4">
        <Link
          to={`/books/${book.slug || book.id}`}
          className="h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
          aria-label={book.title}
        >
          {book.coverImageUrl ? (
            <Image src={book.coverImageUrl} alt={`${book.title} cover`} fittingType="fill" className="h-full w-full" />
          ) : null}
        </Link>

        <div className="min-w-0 flex-1">
          <Link
            to={`/books/${book.slug || book.id}`}
            className="text-lg font-extrabold leading-tight text-foreground hover:text-primary"
          >
            {displayTitle(book.title)}
          </Link>
          {authorCreditName(book.author) ? <p className="text-sm text-muted-foreground">{authorCreditName(book.author)}</p> : null}
          {book.ageRange ? <p className="text-xs text-muted-foreground">{book.ageRange}</p> : null}

          <div
            role="progressbar"
            aria-label={`Reading progress for ${book.title}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-1.5 text-sm font-semibold text-foreground">
            {total > 0 ? `Page ${page} of ${total} · ${percent}%` : `Page ${page} · ${percent}%`}
          </p>

          <Link
            to={`/read-along/${book.id}`}
            className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <BookOpen className="h-4 w-4" /> {finished ? "Read again" : "Continue reading"}
          </Link>
          {finished && (
            <p className="mt-2 text-sm text-muted-foreground">
              Finished.{" "}
              <Link to={book.series ? `/series` : "/books?format=fiction"} className="font-semibold text-primary underline underline-offset-2">
                Choose the next book
              </Link>
            </p>
          )}
        </div>
      </div>
    </li>
  );
}