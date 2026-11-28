import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Clock, Headphones, GraduationCap } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import { ageText, readAlongPath, readingMinutes, themeLabel, themeTags } from "@/lib/bookFilters";
import PaperbackButton from "@/components/shared/PaperbackButton";
import ColoringBookActions from "@/components/books/ColoringBookActions";
import { isColoringBook } from "@/lib/coloringBooks";
import { categoryLabel } from "@/lib/categoryLabels";
import AuthorLink from "@/components/shared/AuthorLink";
import BookEditionSwitch from "@/components/books/BookEditionSwitch";

// Book page hero: cover, title, badges, themes, the Read for Me button into the
// existing /read-along/{id} reader, and the Amazon paperback link (hidden while
// amazon_url is empty).
export default function BookHeroPanel({ book, editions = [], afterDescription = null }) {
  const tags = themeTags(book);
  const minutes = readingMinutes(book);
  // Coloring books are printables: no read-along, no narration, just the file.
  const coloring = isColoringBook(book);

  return (
    <div className="grid md:grid-cols-[300px_1fr] gap-8 md:gap-12 items-start">
      <div className="rounded-2xl overflow-hidden bg-muted soft-shadow aspect-[2/3]">
        <BookCover record={book} title={book.title} alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`} />
      </div>

      <div>
        {hasText(book.category) && (
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
            {categoryLabel(book.category)}
          </span>
        )}
        <h1 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground leading-tight text-balance">
          {book.title}
        </h1>
        {hasText(book.catalogNumber) && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {hasText(book.catalogCategory) && (
              <span className="px-2 py-0.5 rounded-full bg-muted font-semibold text-foreground/70">
                {book.catalogCategory}
              </span>
            )}
            <span className="font-semibold tracking-wide">{book.catalogNumber}</span>
          </p>
        )}
        {hasText(book.author) && (
          <p className="mt-2 text-muted-foreground">
            by <AuthorLink name={book.author} />
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          {hasText(ageText(book)) && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <GraduationCap className="w-4 h-4 text-primary" /> {ageText(book)}
            </span>
          )}
          {minutes > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-primary" /> ~{minutes} min read-aloud
            </span>
          )}
        </div>

        {/* Every title with more than one language version offers the other
            editions right under its title, so a family finds the English or
            Telugu version without hunting down the page. */}
        {editions.length > 1 && (
          <div className="mt-5">
            <BookEditionSwitch book={book} editions={editions} />
          </div>
        )}

        {hasText(book.short_description) && (
          <p className="mt-5 text-lg text-foreground/80 leading-relaxed">{book.short_description}</p>
        )}

        {/* A page may add one quiet block of its own directly under the
            description, above the Read for Me controls. Only the page that passes
            it renders anything here. */}
        {afterDescription}

        {tags.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {tags.map((t) => (
              <Link
                key={t}
                to={`/books?theme=${t}`}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-card border border-border text-foreground/80 hover:border-primary hover:text-primary transition-colors"
              >
                {themeLabel(t)}
              </Link>
            ))}
          </div>
        )}

        {coloring ? (
          <>
            <div className="mt-7">
              <ColoringBookActions book={book} />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              A printable coloring book: download the PDF or send it straight to your printer — then color the pages in.
            </p>
          </>
        ) : book.coming_soon ? (
          <div className="mt-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-accent/20 px-4 py-2.5 text-sm font-bold text-foreground">
              <Clock className="w-4 h-4" aria-hidden="true" /> Coming soon
            </span>
            <p className="mt-3 text-sm text-muted-foreground">
              This title is announced but not open yet. The online reader and the buy links appear
              here as soon as the pages are in place.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to={readAlongPath(book)}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
              >
                <Headphones className="w-5 h-5" /> Read for Me
              </Link>
              <PaperbackButton
                book={book}
                withPrice
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-card border border-border text-foreground font-semibold hover:border-primary/40 transition-colors"
              />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Read for Me opens the full-screen reader with narration; titles with read-along timing also highlight the words as they are read.
            </p>
          </>
        )}
      </div>
    </div>
  );
}