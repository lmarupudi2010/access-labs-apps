import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ChevronLeft, ChevronRight, Clock, Headphones } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import SectionHeading from "@/components/home/SectionHeading";
import { hasText } from "@/lib/homeUtils";
import { ageText, bookPath, readingMinutes } from "@/lib/bookFilters";
import ColoringBookActions from "@/components/books/ColoringBookActions";
import { isColoringBook } from "@/lib/coloringBooks";

// Featured stories carousel. Uses the books marked featured; when fewer than a
// few are marked, it tops up from the published catalogue so the row is never
// sparse. Hidden entirely if nothing is published yet.
export default function FeaturedBooksCarousel() {
  const [books, setBooks] = useState([]);
  const scroller = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [featured, published] = await Promise.all([
        base44.entities.Book.filter({ featured: true, isPublished: true }, "sortOrder", 12).catch(() => []),
        base44.entities.Book.filter({ isPublished: true }, "sortOrder", 12).catch(() => []),
      ]);
      if (cancelled) return;
      const seen = new Set();
      const merged = [...(featured || []), ...(published || [])]
        .filter((b) => b && b.id && !seen.has(b.id) && seen.add(b.id))
        .slice(0, 10);
      setBooks(merged);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (books.length === 0) return null;

  const scrollBy = (dx) => {
    if (scroller.current) scroller.current.scrollBy({ left: dx, behavior: "smooth" });
  };

  return (
    <section className="container-pad mx-auto max-w-pad py-16">
      <SectionHeading
        title="Featured stories"
        viewAllLabel="Browse the library"
        viewAllTo="/books"
      />

      <div className="relative">
        <div
          ref={scroller}
          className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 hide-scrollbar"
        >
          {books.map((book) => (
            <article
              key={book.id}
              className="snap-start shrink-0 w-[240px] sm:w-[260px] rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col"
            >
              <Link to={bookPath(book)} className="block h-56 bg-muted overflow-hidden">
                {book.coverImageUrl ? (
                  <Image
                    src={book.coverImageUrl}
                    alt={`Cover of ${book.title} by Namu Marupudi`}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                    fittingType="fill"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                    <BookOpen className="w-10 h-10" strokeWidth={1.5} />
                  </div>
                )}
              </Link>
              <div className="p-4 flex flex-col flex-1">
                <Link to={bookPath(book)}>
                  <h3 className="font-bold text-foreground leading-tight hover:text-primary transition-colors line-clamp-2">
                    {book.title}
                  </h3>
                </Link>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {hasText(ageText(book)) && <span className="font-semibold">{ageText(book)}</span>}
                  {readingMinutes(book) > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> ~{readingMinutes(book)} min
                    </span>
                  )}
                </div>
                {isColoringBook(book) ? (
                  <div className="mt-auto pt-4">
                    <ColoringBookActions book={book} compact />
                  </div>
                ) : (
                  <Link
                    to={bookPath(book)}
                    className="mt-auto pt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
                  >
                    <Headphones className="w-4 h-4" /> Read for Me
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="hidden md:flex items-center justify-end gap-2 mt-5">
          <button
            onClick={() => scrollBy(-560)}
            aria-label="Scroll featured stories left"
            className="w-10 h-10 rounded-xl bg-card border border-border flex items-center justify-center hover:border-primary transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => scrollBy(560)}
            aria-label="Scroll featured stories right"
            className="w-10 h-10 rounded-xl bg-card border border-border flex items-center justify-center hover:border-primary transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </section>
  );
}