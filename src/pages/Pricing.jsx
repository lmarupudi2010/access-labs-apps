import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import usePlans from "@/hooks/usePlans";
import PlanComparisonTable from "@/components/membership/PlanComparisonTable";
import PlainTerm from "@/components/shared/PlainTerm";
import { digitalPriceOf, formatUsd, hardcoverPriceOf, paperbackPriceOf } from "@/lib/bookPrices";

// The book prices, in one short table. Every "from" figure is the lowest price
// the catalogue itself holds for that format, read from the book records so the
// table can never quote a price the cards do not.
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

export default function Pricing() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const { plans } = usePlans();
  const [books, setBooks] = useState(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book
      .filter({ isPublished: true }, "-created_date", 500)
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
    <PageShell
      setting={setting}
      seo={{
        title: "Book prices and membership plans",
        description:
          "What a digital story, a paperback, a hardcover and a bundle cost, and what the Free, Reader and Family Plus plans include.",
        path: "/pricing",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-12">
        <h1 className="font-display text-4xl font-extrabold text-foreground">Book prices</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          One price per format, taken from the book itself. A paperback or hardcover price is shown when that edition has a store link.
        </p>

        <div className="mt-8 max-w-2xl rounded-2xl border border-border bg-card px-6 py-2 soft-shadow">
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
          <PriceRow
            label="Bundles"
            note="Several stories in one book, priced by size"
            amount="Saving shown on each bundle"
          />
        </div>

        <p className="mt-5 text-sm font-semibold text-muted-foreground">
          Print prices are the ones on the book, and only for an edition that has a store link.
        </p>

        <p className="mt-5 text-sm text-muted-foreground">
          Membership plans are on the{" "}
          <Link to="/membership" className="font-semibold text-primary underline underline-offset-2">
            membership page
          </Link>
          .
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/books"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <BookOpen className="h-4 w-4" /> Browse the library
          </Link>
          <Link
            to="/membership"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40"
          >
            See membership plans
          </Link>
          <Link
            to="/faq"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40"
          >
            Read the FAQ
          </Link>
        </div>

        {/* Free, Reader and Family Plus side by side: prices, printables and
            child profiles, every figure read from the plan records. */}
        <PlanComparisonTable plans={plans} />
        <PlainTerm term="family-plus" className="mt-3" />
      </div>
    </PageShell>
  );
}