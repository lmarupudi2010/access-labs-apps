import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import { hasText } from "@/lib/homeUtils";

// The hero's book wall: every featured title, scrolling gently past in two
// columns. Each cover is its own link, so a parent can open any book straight
// from the top of the page instead of waiting for one card to rotate.
function Cover({ book, hidden }) {
  const to = hasText(book.slug) ? `/books/${book.slug}` : "/books";
  return (
    <Link
      to={to}
      tabIndex={hidden ? -1 : undefined}
      aria-hidden={hidden || undefined}
      className="group/cover mb-3 block shrink-0 rounded-xl overflow-hidden border border-border bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      title={book.title}
    >
      <Image
        src={resolveImage(book)}
        alt={hidden ? "" : `Cover of ${book.title}`}
        className="w-full aspect-[3/4] transition-transform duration-500 group-hover/cover:scale-[1.04]"
        fittingType="contain"
      />
    </Link>
  );
}

function Column({ books, reverse }) {
  if (!books.length) return null;
  return (
    <div className={`hero-marquee__col ${reverse ? "hero-marquee__col--reverse" : ""}`}>
      {books.map((book) => (
        <Cover key={book.id} book={book} />
      ))}
      {/* The second pass makes the loop seamless; it is never focusable. */}
      {books.map((book) => (
        <Cover key={`again-${book.id}`} book={book} hidden />
      ))}
    </div>
  );
}

export default function HeroBookMarquee({ books = [] }) {
  const list = useMemo(
    () => (books || []).filter((book) => hasText(resolveImage(book))),
    [books]
  );

  if (list.length === 0) {
    return (
      <div className="rounded-3xl border border-border bg-card soft-shadow-lg aspect-[5/4] flex items-center justify-center">
        <BookOpen className="w-12 h-12 text-muted-foreground/30" strokeWidth={1.5} />
      </div>
    );
  }

  // Split so both columns are full and the two halves never repeat each other.
  const mid = Math.ceil(list.length / 2);
  const left = list.slice(0, mid);
  const right = list.slice(mid).length ? list.slice(mid) : list.slice(0, mid);

  return (
    <div className="hero-marquee group relative rounded-3xl overflow-hidden border border-border bg-card soft-shadow-lg">
      <div className="hero-marquee__track">
        <Column books={left} />
        <Column books={right} reverse />
      </div>
      {/* Soft edges so the covers fade out rather than cut off. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-card to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card to-transparent" />
    </div>
  );
}