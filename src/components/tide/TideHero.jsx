import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Headphones } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { bookCheckoutHref } from "@/lib/checkoutLinks";
import { digitalPrice } from "@/lib/bookPricing";
import { authorCreditName } from "@/lib/authors";

// The opening spread of the book's landing page: the title set in the display
// serif, the one-line pitch, the facts a reader checks first, and the two ways
// in — read it now, or buy it — with the cover framed beside them.
export default function TideHero({ book }) {
  const price = Number(digitalPrice(book) || book.price || 0).toFixed(2);
  const facts = [
    book.ageRange || "Ages 16+",
    book.pageCount ? `${book.pageCount} pages` : null,
    book.category || "Fiction",
    book.catalogNumber || null,
  ].filter(Boolean);

  return (
    <section className="border-b border-border">
      <div className="container-pad mx-auto grid max-w-pad gap-12 py-14 md:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16">
        <div>
          <p className="font-body text-[11px] font-bold uppercase tracking-[0.3em] text-coral">
            {authorCreditName(book.author) ? `A novel by ${authorCreditName(book.author)}` : "A novel"}
          </p>
          <h1 className="mt-5 max-w-[13ch] font-book text-[2.75rem] leading-[1.03] tracking-[-0.02em] text-foreground sm:text-6xl lg:text-[4.25rem]">
            {book.title}
          </h1>
          <p className="mt-6 max-w-xl font-serif text-lg leading-relaxed text-foreground/75 sm:text-xl">
            {book.short_description}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 font-body text-sm text-foreground/60">
            {facts.map((fact, i) => (
              <React.Fragment key={fact}>
                {i > 0 && <span aria-hidden="true" className="h-3 w-px bg-border" />}
                <span>{fact}</span>
              </React.Fragment>
            ))}
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              to={`/read-along/${book.id}`}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Headphones className="h-4 w-4" /> Read for Me
            </Link>
            <Link
              to={bookCheckoutHref(book.id)}
              className="inline-flex items-center gap-2 rounded-xl border border-foreground/20 px-6 py-3.5 font-semibold text-foreground transition-colors hover:border-foreground/40 hover:bg-card"
            >
              Buy the book · ${price}
            </Link>
          </div>

          <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 font-body text-sm text-foreground/55">
            <Link
              to="/redeem"
              className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
            >
              Start free with a 7-day code <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <span aria-hidden="true">·</span>
            <span>Narrated on every page</span>
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[21rem] lg:max-w-[24rem]">
          <div aria-hidden="true" className="absolute -inset-3 rounded-[1.75rem] border border-border" />
          <div className="relative aspect-[2/3] overflow-hidden rounded-[1.25rem] bg-card soft-shadow-lg ring-1 ring-foreground/10">
            <BookCover record={book} />
          </div>
        </div>
      </div>
    </section>
  );
}