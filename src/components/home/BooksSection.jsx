import React from "react";
import SectionHeading from "@/components/home/SectionHeading";
import BookFinder from "@/components/books/BookFinder";

// The home catalogue keeps its editable heading, then hands the grid to the
// shared book finder so age, theme, skill, format and series filters work here
// too — with the same shareable link as the Library.
export default function BooksSection({ setting }) {
  return (
    <section id="books" className="bg-secondary/40 border-y border-border scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad py-20">
        <SectionHeading
          title={setting?.booksSectionTitle}
          viewAllLabel="View All Books"
          viewAllTo="/books"
        />
        <div className="mt-8">
          <BookFinder limit={8} showHeading={false} viewAllTo="/books" />
        </div>
      </div>
    </section>
  );
}