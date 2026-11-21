import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import BookCover from "@/components/shared/BookCover";

// The same story in two languages. The English edition is the one this page is
// about; the Telugu edition has its own page and its own price, and is linked
// rather than mixed into this one.
export default function TideEditions({ book, telugu }) {
  return (
    <section className="border-b border-border bg-card/60">
      <div className="container-pad mx-auto max-w-pad py-16 md:py-24">
        <p className="font-body text-[11px] font-bold uppercase tracking-[0.3em] text-coral">
          Editions
        </p>
        <h2 className="mt-4 max-w-lg font-book text-3xl leading-tight text-foreground">
          Read it in English or Telugu.
        </h2>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="flex gap-5 rounded-2xl border border-border bg-background p-5">
            <div className="w-20 shrink-0 overflow-hidden rounded-lg ring-1 ring-foreground/10">
              <div className="aspect-[2/3]">
                <BookCover record={book} />
              </div>
            </div>
            <div>
              <p className="font-body text-[11px] font-bold uppercase tracking-[0.18em] text-foreground/50">
                English
              </p>
              <p className="mt-1.5 font-book text-lg leading-snug text-foreground">{book.title}</p>
              <p className="mt-2 font-serif text-[15px] leading-relaxed text-foreground/65">
                The edition you are reading about, with narrated read-along on every page.
              </p>
              <Link
                to={`/books/${book.slug}`}
                className="mt-3 inline-flex items-center gap-1 font-body text-sm font-semibold text-primary underline-offset-4 hover:underline"
              >
                Full book page <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {telugu && (
            <div className="flex gap-5 rounded-2xl border border-border bg-background p-5">
              <div className="w-20 shrink-0 overflow-hidden rounded-lg ring-1 ring-foreground/10">
                <div className="aspect-[2/3]">
                  <BookCover record={telugu} />
                </div>
              </div>
              <div>
                <p className="font-body text-[11px] font-bold uppercase tracking-[0.18em] text-foreground/50">
                  Telugu
                </p>
                <p className="mt-1.5 font-book text-lg leading-snug text-foreground">{telugu.title}</p>
                <p className="mt-2 font-serif text-[15px] leading-relaxed text-foreground/65">
                  The Telugu edition of the same story, read aloud in Telugu.
                </p>
                <Link
                  to={`/books/${telugu.slug}`}
                  className="mt-3 inline-flex items-center gap-1 font-body text-sm font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Open the Telugu edition <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}