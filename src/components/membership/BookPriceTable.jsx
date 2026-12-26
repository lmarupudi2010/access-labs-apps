import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { digitalPriceOf, formatUsd, hardcoverPriceOf, paperbackPriceOf } from "@/lib/bookPrices";

function lowest(books, of) {
  const prices = books.map(of).filter((n) => n != null);
  return prices.length ? Math.min(...prices) : null;
}

function PriceRow({ label, amount, note }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border py-3 last:border-0">
      <span className="font-semibold text-foreground">
        {label}
        {note && <span className="block text-sm font-normal text-muted-foreground">{note}</span>}
      </span>
      <span className="shrink-0 font-display text-lg font-extrabold text-foreground">{amount}</span>
    </div>
  );
}

// Book prices live on the membership page, so /pricing and /membership are one page.
export default function BookPriceTable() {
  const [books, setBooks] = useState(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book.filter({ isPublished: true }, "-created_date", 500)
      .then((page) => {
        if (!cancelled) setBooks(page?.items || page || []);
      })
      .catch(() => {
        if (!cancelled) setBooks([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const singles = (books || []).filter((book) => !(book.member_book_ids || []).length);
  const digital = lowest(singles, digitalPriceOf);
  const paper = lowest(
    (books || []).filter((book) => String(book.amazon_url || "").trim()),
    paperbackPriceOf
  );
  const hardcover = lowest(
    (books || []).filter((book) => String(book.hardcover_url || "").trim()),
    hardcoverPriceOf
  );
  const ready = books !== null;

  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-extrabold text-foreground">Book prices</h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        One price per format, taken from the book itself. A paperback or hardcover price is shown when that edition has a store link.
      </p>
      <div className="mt-6 max-w-2xl rounded-2xl border border-border bg-card px-6 py-2 soft-shadow">
        <PriceRow
          label="Digital single story"
          note="The full story with read-along narration, read on this site"
          amount={ready ? (digital ? `from ${formatUsd(digital)}` : "—") : "…"}
        />
        <PriceRow
          label="Paperback"
          note="Printed and shipped by Amazon"
          amount={ready ? (paper ? `from ${formatUsd(paper)}` : "—") : "…"}
        />
        <PriceRow
          label="Hardcover"
          note="Printed and shipped by Amazon"
          amount={ready ? (hardcover ? `from ${formatUsd(hardcover)}` : "—") : "…"}
        />
        <PriceRow label="Bundles" note="Several stories in one book, priced by size" amount="Saving shown on each bundle" />
      </div>
    </section>
  );
}
