import React from "react";
import { ExternalLink, Truck } from "lucide-react";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { formatPaperPrice } from "@/lib/bookPricing";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

// The paperback line on a book page, in one of two modes set by the admin-only
// SiteSetting flag "paperbackDirect":
//   OFF (default): "Also in paperback on Amazon" and nothing else. Only shown
//   when the book actually has an amazon_url — no placeholder otherwise.
//   ON: the two paperback offers, attached to the book's own paperback price.
//   A book with no paperback price set shows no promotion at all.
// Links leave the app in a new tab; under a store build the app's grown-up gate
// intercepts every outward link on its own.
export const PAPERBACK_OFFERS = [
  "Free shipping on orders over $35",
  "Buy 3 paperbacks, get the 4th free",
];

export default function PaperbackOffer({ book, setting, className = "" }) {
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();
  const amazon = String(book?.amazon_url || "").trim();
  if (!amazon) return null;

  const direct = setting?.paperbackDirect === true;
  const price = book?.price_paper_usd;
  const hasPrice = price !== undefined && price !== null && price !== "" && Number(price) > 0;
  const promo = direct && hasPrice && !storeBuild;

  return (
    <div className={`rounded-2xl border border-border bg-card p-4 ${className}`}>
      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-foreground">
        Also in paperback on Amazon
        <a
          href={amazon}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2"
        >
          Open the listing <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </p>
      {promo && (
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-sm font-semibold text-foreground">
            Paperback {formatPaperPrice(book, currency)}
          </p>
          <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
            {PAPERBACK_OFFERS.map((offer) => (
              <li key={offer} className="flex items-start gap-2">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {offer}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}