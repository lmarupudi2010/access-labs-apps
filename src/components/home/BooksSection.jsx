import React from "react";
import BookCard from "@/components/shared/BookCard";
import SectionHeading from "@/components/home/SectionHeading";

export default function BooksSection({ setting, books }) {
  const list = (books || []).slice(0, 8);
  return (
    <section id="books" className="bg-secondary/40 border-y border-border scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad py-20">
        <SectionHeading
          title={setting?.booksSectionTitle}
          viewAllLabel="View All Books"
          viewAllTo="/Catalog/Books"
        />
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
            No books published yet.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {list.map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}