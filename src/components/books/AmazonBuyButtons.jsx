import React from "react";
import { Link } from "react-router-dom";
import { BookMarked, ExternalLink, MonitorSmartphone, Tablet } from "lucide-react";
import useAmazonStore from "@/hooks/useAmazonStore";
import { amazonListing } from "@/lib/bookPricing";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import { digitalEditionPath } from "@/lib/digitalEdition";

const BUTTON =
  "inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-6 py-3.5 font-semibold text-foreground transition-colors hover:border-primary/40";

const isExternal = (href) => /^https?:\/\//i.test(String(href || ""));

// The retail and digital buttons on a book page. Only a listing the record really
// holds is linked: no Amazon search page stands in for a paperback or Kindle
// edition that is not listed, and the button is not there until the link is. In
// its place the book's read-along player is offered. The digital edition is
// the read-along.
export default function AmazonBuyButtons({ book }) {
  const storeBuild = useStoreBuild();
  const { storeKey } = useAmazonStore();
  if (storeBuild || !book) return null;

  // The paperback: the recorded listing, opened in the visitor's own store when
  // the record carries an ASIN that store can address.
  const recorded = String(book.amazon_url || "").trim();
  const listing = recorded ? amazonListing(book, storeKey) : null;
  const paperHref = listing?.url || recorded;
  const paperLabel = `Amazon paperback${listing?.price ? ` · ${listing.price}` : ""}`;
  const kindle = String(book.kindle_url || "").trim();
  const digital = digitalEditionPath(book);

  return (
    <div className="flex flex-wrap items-center gap-3">
      {paperHref && (
        <a href={paperHref} target="_blank" rel="noopener noreferrer" className={BUTTON}>
          <BookMarked className="h-5 w-5 text-primary" aria-hidden="true" />
          {paperLabel}
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      )}
      {kindle && (
        <a href={kindle} target="_blank" rel="noopener noreferrer" className={BUTTON}>
          <Tablet className="h-5 w-5 text-primary" aria-hidden="true" />
          Kindle edition
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      )}
      {digital &&
        (isExternal(digital) ? (
          <a href={digital} target="_blank" rel="noopener noreferrer" className={BUTTON}>
            <MonitorSmartphone className="h-5 w-5 text-primary" aria-hidden="true" />
            Digital edition on this site
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        ) : (
          <Link to={digital} className={BUTTON}>
            <MonitorSmartphone className="h-5 w-5 text-primary" aria-hidden="true" />
            Digital edition on this site
          </Link>
        ))}
    </div>
  );
}