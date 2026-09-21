import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { BookOpen } from "lucide-react";

// Curated Unsplash photos of parents reading with children.
const READING_PHOTOS = [
  "https://images.unsplash.com/photo-1583468982228-19f19164aee2?fm=jpg&q=80&w=600&fit=crop",
  "https://images.unsplash.com/photo-1713942590283-59867d5e3f8d?fm=jpg&q=80&w=600&fit=crop",
  "https://images.unsplash.com/photo-1491439996916-067ed99cba60?fm=jpg&q=80&w=600&fit=crop",
  "https://images.unsplash.com/photo-1758687126981-417a59c589a9?fm=jpg&q=80&w=600&fit=crop",
  "https://images.unsplash.com/photo-1543556153-663aaf154a81?fm=jpg&q=80&w=600&fit=crop",
  "https://images.unsplash.com/photo-1714646793149-189cc073b387?fm=jpg&q=80&w=600&fit=crop",
  "https://images.unsplash.com/photo-1758874961220-38296d64a674?fm=jpg&q=80&w=600&fit=crop",
  "https://images.unsplash.com/photo-1532789339108-2ebc484efbf1?fm=jpg&q=80&w=600&fit=crop",
  "https://images.unsplash.com/photo-1645818985771-be09e22cdef1?fm=jpg&q=80&w=600&fit=crop",
  "https://images.unsplash.com/photo-1503676262381-6f8b1be5f1d5?fm=jpg&q=80&w=600&fit=crop",
];

const AUTO_ADVANCE_MS = 30000;

export default function ReadingGallerySection({ books }) {
  // Build an alternating list: reading photo, book cover, reading photo, book cover...
  const bookCovers = (books || []).filter((b) => b.coverImageUrl);
  const items = [];
  const maxItems = 18;
  let photoIdx = 0;
  let bookIdx = 0;
  while (items.length < maxItems) {
    if (items.length % 2 === 0) {
      items.push({ type: "reading", src: READING_PHOTOS[photoIdx % READING_PHOTOS.length] });
      photoIdx++;
    } else {
      if (bookCovers.length > 0) {
        const book = bookCovers[bookIdx % bookCovers.length];
        items.push({ type: "book", book });
        bookIdx++;
      } else {
        items.push({ type: "reading", src: READING_PHOTOS[photoIdx % READING_PHOTOS.length] });
        photoIdx++;
      }
    }
  }

  const stripRef = useRef(null);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);

  // Compute how many viewport-width pages fit in the scroll content.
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
      // Clamp active page if shrink reduced page count
      setActivePage((p) => Math.min(p, Math.max(0, pageCount - 1)));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  // Auto-advance every 30 seconds.
  useEffect(() => {
    if (pageCount <= 1) return;
    const id = setInterval(() => {
      setActivePage((p) => (p + 1) % pageCount);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(id);
  }, [pageCount]);

  // Scroll the strip when the active page changes.
  const goToPage = useCallback((page) => {
    const el = stripRef.current;
    if (!el) return;
    const viewport = el.clientWidth;
    el.scrollTo({ left: page * viewport, behavior: "smooth" });
    setActivePage(page);
  }, []);

  // Keep active page in sync when user scrolls manually.
  const onScroll = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const viewport = el.clientWidth;
    if (viewport <= 0) return;
    const page = Math.round(el.scrollLeft / viewport);
    setActivePage((p) => (p !== page ? page : p));
  }, []);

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
        {items.map((item, i) =>
          item.type === "reading" ? (
            <div
              key={`reading-${i}`}
              className="flex-shrink-0 w-64 h-80 rounded-2xl overflow-hidden bg-muted soft-shadow snap-center group"
            >
              <Image
                src={item.src}
                alt="A parent reading with their child"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                fittingType="fill"
              />
            </div>
          ) : (
            <Link
              key={`book-${i}-${item.book.id}`}
              to={`/Catalog/Books/${item.book.id}`}
              className="flex-shrink-0 w-64 h-80 rounded-2xl overflow-hidden bg-card border border-border soft-shadow snap-center group relative block"
            >
              {item.book.coverImageUrl ? (
                <Image
                  src={item.book.coverImageUrl}
                  alt={item.book.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  fittingType="fill"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                  <BookOpen className="w-10 h-10" strokeWidth={1.5} />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
                <div className="text-primary-foreground text-sm font-semibold leading-snug">
                  {item.book.title}
                </div>
              </div>
            </Link>
          )
        )}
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