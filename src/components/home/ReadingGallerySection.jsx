import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { BookOpen } from "lucide-react";

const AUTO_ADVANCE_MS = 30000;

export default function ReadingGallerySection({ books }) {
  const bookCovers = (books || []).filter((b) => b.coverImageUrl);

  const stripRef = useRef(null);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);

  const computePages = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const viewport = el.clientWidth;
    if (viewport <= 0) return;
    const total = el.scrollWidth;
    const pages = Math.max(1, Math.ceil(total / viewport));
    setPageCount(pages);
  }, []);

  useEffect(() => {
    computePages();
    const onResize = () => {
      computePages();
      setActivePage((p) => Math.min(p, Math.max(0, pageCount - 1)));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookCovers.length]);

  useEffect(() => {
    if (pageCount <= 1) return;
    const id = setInterval(() => {
      setActivePage((p) => (p + 1) % pageCount);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(id);
  }, [pageCount]);

  const goToPage = useCallback((page) => {
    const el = stripRef.current;
    if (!el) return;
    const viewport = el.clientWidth;
    el.scrollTo({ left: page * viewport, behavior: "smooth" });
    setActivePage(page);
  }, []);

  const onScroll = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const viewport = el.clientWidth;
    if (viewport <= 0) return;
    const page = Math.round(el.scrollLeft / viewport);
    setActivePage((p) => (p !== page ? page : p));
  }, []);

  if (bookCovers.length === 0) return null;

  return (
    <section className="bg-background py-16 md:py-20 overflow-hidden">
      <div className="container-pad mx-auto max-w-pad mb-8">
        <h2 className="text-3xl md:text-4xl font-extrabold text-foreground text-balance">
          Stories Shared, Memories Made
        </h2>
        <p className="mt-3 text-muted-foreground max-w-2xl">
          A glimpse into the reading moments happening in homes like yours — alongside the books that make them possible.
        </p>
      </div>

      {/* Horizontal scroll strip */}
      <div
        ref={stripRef}
        onScroll={onScroll}
        className="flex gap-4 overflow-x-auto px-[max(1.25rem,5vw)] pb-4 snap-x snap-mandatory hide-scrollbar scroll-smooth"
      >
        {bookCovers.map((book) => (
          <Link
            key={book.id}
            to={`/Catalog/Books/${book.id}`}
            className="flex-shrink-0 w-64 h-80 rounded-2xl overflow-hidden bg-card border border-border soft-shadow snap-center group relative block"
          >
            <Image
              src={book.coverImageUrl}
              alt={book.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              fittingType="fill"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
              <div className="text-primary-foreground text-sm font-semibold leading-snug">
                {book.title}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Page dots */}
      {pageCount > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          {Array.from({ length: pageCount }).map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to page ${i + 1}`}
              onClick={() => goToPage(i)}
              className={`h-2.5 rounded-full transition-all duration-300 ${
                i === activePage
                  ? "w-8 bg-primary"
                  : "w-2.5 bg-muted-foreground/30 hover:bg-muted-foreground/50"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}