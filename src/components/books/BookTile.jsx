import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Clock, Headphones } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { ageText, bookPath, readingMinutes, themeLabel, themeTags } from "@/lib/bookFilters";
import ColoringBookActions from "@/components/books/ColoringBookActions";
import LookInsideModal from "@/components/books/LookInsideModal";
import { isColoringBook } from "@/lib/coloringBooks";
import { formatDigitalPrice, formatPaperPrice, isBookFree } from "@/lib/bookPricing";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";

const PAID_PRINT_FORMATS = ["Picture Book", "Chapter Book"];

// One book in the library grid. The whole tile links to the book page; the
// "Read for Me" and "Look inside" affordances sit beside it (never nested
// inside the link). Every card carries the price of both formats it offers.
export default function BookTile({ book }) {
  const [lookInside, setLookInside] = useState(false);
  const currency = useVisitorCurrency();
  const tags = themeTags(book).slice(0, 3);
  const minutes = readingMinutes(book);

  const free = isBookFree(book);
  const digital = formatDigitalPrice(book, currency);
  const paper = formatPaperPrice(book, currency);
  // A paperback badge shows when the book records its own paperback price, and
  // for paid picture and chapter books it falls back to the standard $9.99.
  const hasStoredPaperPrice =
    Number(book.price_paper_usd) > 0 || Number(book.price_paper_inr) > 0;
  const showsPaper =
    hasStoredPaperPrice || (!free && PAID_PRINT_FORMATS.includes(String(book.category || "")));

  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <Link to={bookPath(book)} className="block">
        <div className="relative h-56 bg-muted overflow-hidden">
          {book.coverImageUrl ? (
            <Image
              src={book.coverImageUrl}
              alt={`Cover of ${book.title} by Namu Marupudi`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              fittingType="fill"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
              <BookOpen className="w-10 h-10" strokeWidth={1.5} />
            </div>
          )}
          {free && (
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-background/90 text-primary backdrop-blur">
              Free to read
            </span>
          )}
          {book.readAlongEnabled && (
            <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/90 text-primary-foreground backdrop-blur">
              <Headphones className="w-3 h-3" /> Read-along
            </span>
          )}
        </div>
      </Link>

      <div className="p-5 flex flex-col flex-1">
        <Link to={bookPath(book)}>
          <h3 className="text-lg font-bold text-foreground leading-tight hover:text-primary transition-colors">
            {book.title}
          </h3>
        </Link>
        {hasText(book.author) && <p className="text-sm text-muted-foreground mt-1">by {book.author}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {hasText(ageText(book)) && <span className="font-semibold">{ageText(book)}</span>}
          {minutes > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> ~{minutes} min
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/10 text-primary">
            {free ? "Free" : `${digital} eBook + read-along`}
          </span>
          {showsPaper && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-muted text-foreground/80 border border-border">
              Paperback {paper}
            </span>
          )}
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
          ) : (
            <Link
              to={bookPath(book)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
            >
              <Headphones className="w-4 h-4" /> Read for Me
            </Link>
          )}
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