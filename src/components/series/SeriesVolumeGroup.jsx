import React from "react";
import BookTile from "@/components/books/BookTile";

// One block of the series page: a titled grid of books. Used for a volume of
// single-story books, and for any books in the series that have no volume.
export default function SeriesVolumeGroup({ title, books, startIndex = 0 }) {
  if (!books.length) return null;

  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between gap-4 border-b border-border pb-3">
        <h2 className="font-display text-xl font-extrabold text-foreground">{title}</h2>
        <span className="text-sm font-semibold text-muted-foreground">
          {books.length} {books.length === 1 ? "story" : "stories"}
        </span>
      </div>
      <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {books.map((book, index) => (
          <div key={book.id} className="relative">
            <span className="absolute -top-2 -left-2 z-10 w-8 h-8 rounded-full bg-coral text-coral-foreground text-sm font-bold flex items-center justify-center shadow">
              {startIndex + index + 1}
            </span>
            <BookTile book={book} />
          </div>
        ))}
      </div>
    </section>
  );
}