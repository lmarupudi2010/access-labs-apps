import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import SectionHeading from "@/components/home/SectionHeading";
import CarouselBookCard from "@/components/home/CarouselBookCard";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { withoutRestrictedBooks } from "@/lib/restrictedBooks";

// Hand-picked featured stories. This row reads only books that are both
// published and marked featured — the curation happens in the record, not in the
// component — so a draft or an unfeatured title can never appear here, and it
// never tops itself up from the wider catalogue. While fewer than eight books
// are featured the row stays hidden rather than showing a thin set.
const MAX_BOOKS = 100;
const MIN_BOOKS = 8;

export default function FeaturedBooksCarousel() {
  const [books, setBooks] = useState([]);
  const scroller = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const page = await base44.entities.Book.filter(
        { isPublished: true, featured: true },
        "sortOrder",
        MAX_BOOKS
      ).catch(() => null);
      if (cancelled) return;

      const list = Array.isArray(page) ? page : page?.items || [];
      setBooks(
        withoutRestrictedBooks(withoutArchivedDuplicates(list))
          .filter((book) => book && book.id)
          .slice(0, MAX_BOOKS)
      );
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (books.length < MIN_BOOKS) return null;

  const scrollBy = (dx) => {
    if (scroller.current) scroller.current.scrollBy({ left: dx, behavior: "smooth" });
  };

  return (
    <section className="container-pad mx-auto max-w-pad overflow-x-hidden py-16">
      <SectionHeading
        title="Featured stories"
        viewAllLabel="Browse the library"
        viewAllTo="/books"
      />

      <div className="relative min-w-0 max-w-full">
        <div
          ref={scroller}
          className="flex min-w-0 max-w-full gap-5 overflow-x-auto snap-x snap-mandatory pb-2 hide-scrollbar"
        >
          {books.map((book) => (
            <CarouselBookCard key={book.id} book={book} />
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