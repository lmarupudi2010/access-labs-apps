import React from "react";
import { BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import ReadAlongButton from "@/components/shared/ReadAlongButton";
import BookCardPurchase from "@/components/shared/BookCardPurchase";
import BookPriceBlock from "@/components/books/BookPriceBlock";
import { isColoringBook } from "@/lib/coloringBooks";
import { ageText } from "@/lib/ageBands";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";
import AuthorLink from "@/components/shared/AuthorLink";
import CardRating from "@/components/reviews/CardRating";

export default function BookCard({ book }) {
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link to={`/Catalog/Books/${book.id}`} className="block"><div className="relative aspect-[3/4] bg-muted overflow-hidden">
        <BookCover
          record={book}
          title={book.title}
          alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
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
        <Link to={`/Catalog/Books/${book.id}`}><h3 className="text-lg font-bold text-foreground leading-tight hover:text-primary transition-colors">{book.title}</h3></Link>
        {hasText(book.author) && (
          <p className="text-sm text-muted-foreground mt-1">
            by <AuthorLink name={book.author} />
          </p>
        )}
        <CardRating bookId={book.id} className="mt-1.5" />
        <div className="mt-4 flex items-center justify-between gap-3">
          <BookPriceBlock book={book} compact />
          <BookCardPurchase book={book} />
        </div>
        {!isColoringBook(book) && (
          <div className="mt-3">
            <ReadAlongButton bookId={book.id} compact />
          </div>
        )}
      </div>
    </article>
  );
}