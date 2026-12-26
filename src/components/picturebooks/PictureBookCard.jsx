import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, FileText } from "lucide-react";
import { Image } from "@/components/ui/image";

const PRIMARY_BUTTON =
  "inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90";
const GHOST_BUTTON =
  "inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary";

// One live picture book in the public reader: cover, number, title, and the two
// doors a family actually needs — read it, or print the guide.
export default function PictureBookCard({ book }) {
  const readAlong = book.files?.read_along_page;
  const guide = book.files?.parents_teachers_guide;

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-border bg-card soft-shadow">
      <Link to={`/picture-books/${book.slug}`} className="block bg-muted" aria-label={book.title}>
        <div className="aspect-[3/4] w-full overflow-hidden">
          {book.cover_image_url ? (
            <Image
              src={book.cover_image_url}
              alt={`Front cover of ${book.title}`}
              fittingType="fit"
              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
              Cover coming soon
            </div>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Book {book.book_number}
        </span>
        <h3 className="font-display text-xl font-extrabold leading-snug text-foreground">
          <Link to={`/picture-books/${book.slug}`} className="hover:text-primary">
            {book.title}
          </Link>
        </h3>
        {book.description ? (
          <p className="line-clamp-3 text-sm text-muted-foreground">{book.description}</p>
        ) : null}

        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {readAlong ? (
            <a href={readAlong} target="_blank" rel="noopener noreferrer" className={PRIMARY_BUTTON}>
              <BookOpen className="h-4 w-4" aria-hidden="true" /> Read along
            </a>
          ) : null}
          {guide ? (
            <a href={guide} target="_blank" rel="noopener noreferrer" className={GHOST_BUTTON}>
              <FileText className="h-4 w-4" aria-hidden="true" /> Parents &amp; teachers guide
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}