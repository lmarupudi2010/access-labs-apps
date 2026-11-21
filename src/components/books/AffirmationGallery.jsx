import React from "react";
import { Link } from "react-router-dom";
import { useAffirmations } from "@/hooks/useAffirmations";

const READER_PATH = "/read-along/6aff70e9658c203e9267b62a";

// Every affirmation the book prints, as a wall of small parchment cards. The
// words come from the book's own pages, so the gallery grows with the text and
// shows nothing at all on any other title.
export default function AffirmationGallery({ book }) {
  const { enabled, affirmations } = useAffirmations(book);

  if (!enabled || !affirmations || affirmations.length === 0) return null;

  return (
    <section aria-labelledby="affirmation-gallery" className="mt-12">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
        Affirmations
      </p>
      <h2
        id="affirmation-gallery"
        className="mt-1 font-heading text-2xl font-extrabold text-foreground sm:text-3xl"
      >
        Words from the book
      </h2>
      <p className="mt-2 max-w-2xl text-foreground/70">
        {affirmations.length} lines lifted straight from the pages of {book.title}, for a
        child to read aloud, copy out, or pin above a desk.
      </p>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {affirmations.map((text, index) => (
          <li key={text} className="affirm-card flex">
            <figure className="flex w-full flex-col">
              <span aria-hidden="true" className="affirm-mark">
                &ldquo;
              </span>
              <blockquote className="affirm-quote">{text}</blockquote>
              <figcaption className="affirm-no">
                No. {String(index + 1).padStart(2, "0")}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>

      <p className="mt-5 text-sm">
        <Link to={READER_PATH} className="font-semibold text-primary hover:underline">
          Read {book.title}
        </Link>
      </p>
    </section>
  );
}