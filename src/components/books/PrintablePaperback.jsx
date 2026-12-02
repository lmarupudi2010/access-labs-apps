import React from "react";
import { BookMarked, ExternalLink } from "lucide-react";
import useAmazonStore from "@/hooks/useAmazonStore";
import { amazonListing } from "@/lib/bookPricing";
import { formatUsd, paperbackPriceOf } from "@/lib/bookPrices";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

// The paperback edition of an Activity/Workbook, with the price the record holds
// in price_paper_usd. A title with no recorded price and no listing shows
// nothing at all rather than a line about a missing edition.
export default function PrintablePaperback({ book }) {
  const storeBuild = useStoreBuild();
  const { storeKey } = useAmazonStore();
  const price = paperbackPriceOf(book);
  const listing = amazonListing(book, storeKey);
  if (!price && !listing.url) return null;

  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-5 soft-shadow">
      <p className="flex items-center gap-2 text-sm font-bold text-foreground">
        <BookMarked className="h-4 w-4 text-primary" /> Paperback
        {price ? <span className="text-lg font-extrabold">{formatUsd(price)}</span> : null}
      </p>
      {listing.url && !storeBuild && (
        <a
          href={listing.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Buy the paperback on {listing.store.label} <ExternalLink className="h-4 w-4" />
        </a>
      )}
    </section>
  );
}