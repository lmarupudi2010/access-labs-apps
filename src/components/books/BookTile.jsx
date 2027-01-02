import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Clock, Headphones } from "lucide-react";
import { Image } from "@/components/ui/image";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import { ageText, bookPath, hasReadAlong, readingMinutes, themeLabel, themeTags } from "@/lib/bookFilters";
import ColoringBookActions from "@/components/books/ColoringBookActions";
import LookInsideModal from "@/components/books/LookInsideModal";
import { isColoringBook } from "@/lib/coloringBooks";
import BookFormatPrices from "@/components/books/BookFormatPrices";
import BookFormatBadges from "@/components/books/BookFormatBadges";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";
import StageBadge from "@/components/books/StageBadge";
import AuthorLink from "@/components/shared/AuthorLink";
import CardRating from "@/components/reviews/CardRating";
import DrawBookQr from "@/components/books/DrawBookQr";
import { displayTitle } from "@/lib/displayTitle";

// One book in the library grid. The whole tile links to the book page; the
// "Read for Me" and "Look inside" affordances sit beside it (never nested
// inside the link). Every card carries the price of both formats it offers.
export default function BookTile({ book }) {
  const [lookInside, setLookInside] = useState(false);
  const tags = themeTags(book).slice(0, 3);
  const minutes = readingMinutes(book);

  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link to={bookPath(book)} className="block">
        <div className="relative aspect-[2/3] bg-muted overflow-hidden">
          <BookCover
            record={book}
            title={book.title}
            alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
            zoom
          />
          {book.readAlongEnabled && !isColoringBook(book) && (
            <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/90 text-primary-foreground backdrop-blur">
              <Headphones className="w-3 h-3" /> Read-along
            </span>
          )}
          <div className="absolute top-3 left-3">
            <ReadingLevelBadge book={book} onCover />
          </div>
        </div>
      </Link>

      <div className="p-5 flex flex-col flex-1">
        <Link to={bookPath(book)}>
          <h3 className="text-lg font-bold text-foreground leading-tight hover:text-primary transition-colors">
            {displayTitle(book.title)}
          </h3>
        </Link>
        {hasText(book.catalogNumber) && (
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {book.catalogNumber}
          </p>
        )}
        {hasText(book.author) && (
          <p className="text-sm text-muted-foreground mt-1">
            by <AuthorLink name={book.author} />
          </p>
        )}
        <CardRating bookId={book.id} className="mt-1.5" />
        <DrawBookQr book={book} compact />

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          <StageBadge book={book} />
          {hasText(ageText(book)) && <span className="font-semibold">{ageText(book)}</span>}
          {minutes > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> ~{minutes} min
            </span>
          )}
        </div>

        {/* The formats this book offers, at a glance, then each price. */}
        <BookFormatBadges book={book} className="mt-3" />
        <div className="mt-2">
          <BookFormatPrices book={book} digitalLabel="Digital Read-Along Only" />
        </div>

        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span
                key={t}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-primary/8 text-primary border border-primary/15"
              >
                {themeLabel(t)}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4 flex flex-wrap items-center justify-between gap-3">
          {isColoringBook(book) ? (
            <ColoringBookActions book={book} compact />
          ) : hasReadAlong(book) ? (
            <Link
              to={bookPath(book)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
            >
              <Headphones className="w-4 h-4" /> Read for Me
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setLookInside(true)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground/80 hover:text-primary transition-colors"
          >
            <BookOpen className="w-4 h-4" /> Look inside
          </button>
        </div>
      </div>

      {lookInside && <LookInsideModal book={book} onClose={() => setLookInside(false)} />}
    </article>
  );
}