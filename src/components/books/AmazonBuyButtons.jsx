import React from "react";
import { BookMarked, ExternalLink, Tablet } from "lucide-react";
import useAmazonStore from "@/hooks/useAmazonStore";
import { AMAZON_STORES, amazonListing } from "@/lib/bookPricing";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

const BUTTON =
  "inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-6 py-3.5 font-semibold text-foreground transition-colors hover:border-primary/40";

// The two retail buttons on a book page: the paperback on Amazon and the Kindle
// edition. Each opens the book's own listing when the record carries one — in the
// visitor's own Amazon store — and otherwise an Amazon search for the title, so a
// book that is not listed yet still has a way to be looked for.
export default function AmazonBuyButtons({ book }) {
  const storeBuild = useStoreBuild();
  const { storeKey } = useAmazonStore();
  if (storeBuild || !book) return null;

  const store = AMAZON_STORES[storeKey] || AMAZON_STORES.us;
  const listing = amazonListing(book, storeKey);
  const kindle = String(book.kindle_url || "").trim();
  const query = [book.title, book.author]
    .filter((value) => typeof value === "string" && value.trim())
    .join(" ")
    .trim();
  const search = (extra = "") => `https://${store.host}/s?k=${encodeURIComponent(query)}${extra}`;

  const paperHref = listing.url || search();
  const kindleHref = kindle || search("&i=digital-text");
  // A price belongs only to a listing this catalogue really holds for the store
  // the link opens, so a search link is never given one.
  const paperLabel = listing.url
    ? `Amazon paperback${listing.price ? ` · ${listing.price}` : ""}`
    : "Find on Amazon";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a href={paperHref} target="_blank" rel="noopener noreferrer" className={BUTTON}>
        <BookMarked className="h-5 w-5 text-primary" aria-hidden="true" />
        {paperLabel}
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
      <a href={kindleHref} target="_blank" rel="noopener noreferrer" className={BUTTON}>
        <Tablet className="h-5 w-5 text-primary" aria-hidden="true" />
        {kindle ? "Kindle edition" : "Kindle on Amazon"}
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
    </div>
  );
}