import React from "react";
import { Link } from "react-router-dom";
import { Headphones } from "lucide-react";
import { bookCheckoutHref } from "@/lib/checkoutLinks";
import { digitalPrice } from "@/lib/bookPricing";

// The closing band: one clear next step, on the deep teal the site uses for
// decisions, with the quieter ways in beside it.
export default function TideClosing({ book }) {
  const price = Number(digitalPrice(book) || book.price || 0).toFixed(2);

  return (
    <section className="bg-primary text-primary-foreground">
      <div className="container-pad mx-auto max-w-pad py-16 text-center md:py-20">
        <p className="font-body text-[11px] font-bold uppercase tracking-[0.3em] text-primary-foreground/60">
          Start reading
        </p>
        <h2 className="mx-auto mt-4 max-w-lg font-book text-3xl leading-tight md:text-4xl">
          Begin with the first page.
        </h2>
        <p className="mx-auto mt-4 max-w-md font-serif text-lg leading-relaxed text-primary-foreground/75">
          {book.title} opens in the reader, narrated page by page.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link
            to={`/read-along/${book.id}`}
            className="inline-flex items-center gap-2 rounded-xl bg-background px-6 py-3.5 font-semibold text-primary transition-colors hover:bg-background/90"
          >
            <Headphones className="h-4 w-4" /> Read for Me
          </Link>
          <Link
            to={bookCheckoutHref(book.id)}
            className="inline-flex items-center gap-2 rounded-xl border border-primary-foreground/35 px-6 py-3.5 font-semibold text-primary-foreground transition-colors hover:bg-primary-foreground/10"
          >
            Buy the book · ${price}
          </Link>
        </div>

        <p className="mt-6 font-body text-sm text-primary-foreground/65">
          Prefer to try it first?{" "}
          <Link to="/redeem" className="font-semibold text-primary-foreground underline underline-offset-4">
            Redeem a 7-day code
          </Link>
        </p>
      </div>
    </section>
  );
}