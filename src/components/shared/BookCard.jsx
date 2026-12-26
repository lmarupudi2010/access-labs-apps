import React from "react";
import { BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import ReadAlongButton from "@/components/shared/ReadAlongButton";
import BookCardPurchase from "@/components/shared/BookCardPurchase";
import BookPriceBlock from "@/components/books/BookPriceBlock";
import BookFormatBadges from "@/components/books/BookFormatBadges";
import { isColoringBook } from "@/lib/coloringBooks";
import { ageText } from "@/lib/ageBands";
import { bookPath, hasReadAlong } from "@/lib/bookFilters";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";
import AuthorLink from "@/components/shared/AuthorLink";
import CardRating from "@/components/reviews/CardRating";
import DrawBookQr from "@/components/books/DrawBookQr";
import { displayTitle } from "@/lib/displayTitle";

export default function BookCard({ book }) {
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      {/* The card opens the book's own address (/books/{slug}), so the address
          bar never shows a record id. */}
      <Link to={bookPath(book)} className="block"><div className="relative aspect-[2/3] bg-muted overflow-hidden">
        <BookCover
          record={book}
          title={displayTitle(book.title)}
          alt={`Cover of ${displayTitle(book.title)}${book.author ? ` by ${book.author}` : ""}`}
          zoom
        />
        <div className="absolute left-3 top-3">
          <ReadingLevelBadge book={book} onCover />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/85 via-foreground/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
          <div className="text-primary-foreground text-xs font-medium leading-snug">
            {hasText(book.themes) && <div>{book.themes}</div>}
            {ageText(book) && <div className="opacity-80 mt-0.5">{ageText(book)}</div>}
          </div>
        </div>
      </div></Link>
      <div className="p-5 flex flex-col flex-1">
        <Link to={bookPath(book)}><h3 className="text-lg font-bold text-foreground leading-tight hover:text-primary transition-colors">{displayTitle(book.title)}</h3></Link>
        {hasText(book.author) && (
          <p className="text-sm text-muted-foreground mt-1">
            by <AuthorLink name={book.author} />
          </p>
        )}
        <CardRating bookId={book.id} className="mt-1.5" />
        <DrawBookQr book={book} compact />
        <BookFormatBadges book={book} className="mt-3" />
        <div className="mt-3 flex items-center justify-between gap-3">
          <BookPriceBlock book={book} compact />
          <BookCardPurchase book={book} />
        </div>
        {!isColoringBook(book) && hasReadAlong(book) && (
          <div className="mt-3">
            <ReadAlongButton bookId={book.id} compact />
          </div>
        )}
      </div>
    </article>
  );
}