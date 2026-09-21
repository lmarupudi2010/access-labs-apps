import React from "react";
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

export default function ReadingGallerySection({ books }) {
  // Build an alternating list: reading photo, book cover, reading photo, book cover...
  // Continue until we have 10-20 items.
  const bookCovers = (books || []).filter((b) => b.coverImageUrl);
  const items = [];
  const maxItems = 18;
  let photoIdx = 0;
  let bookIdx = 0;
  while (items.length < maxItems) {
    // Alternate: even index = reading photo, odd index = book cover
    if (items.length % 2 === 0) {
      items.push({ type: "reading", src: READING_PHOTOS[photoIdx % READING_PHOTOS.length] });
      photoIdx++;
    } else {
      if (bookCovers.length > 0) {
        const book = bookCovers[bookIdx % bookCovers.length];
        items.push({ type: "book", book });
        bookIdx++;
      } else {
        // No books yet — fill with another reading photo
        items.push({ type: "reading", src: READING_PHOTOS[photoIdx % READING_PHOTOS.length] });
        photoIdx++;
      }
    }
  }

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
      <div className="flex gap-4 overflow-x-auto px-[max(1.25rem,5vw)] pb-4 snap-x snap-mandatory hide-scrollbar">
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
    </section>
  );
}