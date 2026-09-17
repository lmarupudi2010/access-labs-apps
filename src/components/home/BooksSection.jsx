import React from "react";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import SectionHeading from "@/components/home/SectionHeading";
import { hasText } from "@/lib/homeUtils";

function BookCard({ book }) {
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-300">
      <div className="relative h-56 bg-muted overflow-hidden">
        {book.coverImageUrl ? (
          <Image src={book.coverImageUrl} alt={book.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <BookOpen className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/85 via-foreground/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
          <div className="text-primary-foreground text-xs font-medium leading-snug">
            {hasText(book.themes) && <div>{book.themes}</div>}
            {hasText(book.ageRange) && <div className="opacity-80 mt-0.5">{book.ageRange}</div>}
          </div>
        </div>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-foreground leading-tight">{book.title}</h3>
        {hasText(book.author) && <p className="text-sm text-muted-foreground mt-1">by {book.author}</p>}
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-foreground">
            {book.isFree ? "Free" : book.price != null ? `$${book.price}` : ""}
          </span>
          {hasText(book.buyUrl) ? (
            <a
              href={book.buyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              Buy Now
            </a>
          ) : (
            <span className="px-4 py-2 rounded-xl bg-muted text-muted-foreground text-sm font-semibold cursor-not-allowed">
              Buy Now
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export default function BooksSection({ setting, books }) {
  const list = (books || []).slice(0, 4);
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
            {list.map((b) => <BookCard key={b.id} book={b} />)}
          </div>
        )}
      </div>
    </section>
  );
}