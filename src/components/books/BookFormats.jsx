import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Headphones, Printer, BookMarked, Book as BookIcon, Tablet, ExternalLink } from "lucide-react";
import { base44 } from "@/api/base44Client";
import useAmazonStore from "@/hooks/useAmazonStore";
import {
  AMAZON_STORES,
  AMAZON_STORE_KEYS,
  amazonListing,
  amazonMarketplace,
} from "@/lib/bookPricing";
import { digitalPriceOf, formatUsd, paperbackPriceOf } from "@/lib/bookPrices";
import { isColoringBook } from "@/lib/coloringBooks";

import { readAlongPath } from "@/lib/bookFilters";
import ToConfirm from "@/components/books/ToConfirm";
import PaperbackOffer from "@/components/books/PaperbackOffer";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

const ROW = "flex flex-col gap-2 border-b border-border py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6";
const ACTION = "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold min-h-[44px]";

function Row({ icon: Icon, name, detail, missing, action }) {
  return (
    <li className={ROW}>
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-bold text-foreground">
          <Icon className="h-4 w-4 text-primary" /> {name}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
        {missing}
      </div>
      {action && <div className="sm:shrink-0">{action}</div>}
    </li>
  );
}

// The Amazon store a link opens, named from the URL itself.
const amazonStore = (href) => amazonMarketplace(href)?.label || "Amazon";

const amazonButton = (href, label) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={`${ACTION} bg-primary text-primary-foreground hover:bg-primary/90`}>
    {label} <ExternalLink className="h-4 w-4" />
  </a>
);

// Where each format of this title is bought, in plain words. Amazon links come
// from the book's own record — nothing is assumed about an edition that is not
// recorded, and a format with no link says so instead of guessing.
export default function BookFormats({ book }) {
  const storeBuild = useStoreBuild();
  const coloring = isColoringBook(book);
  const amazon = String(book.amazon_url || "").trim();
  const kindle = String(book.kindle_url || "").trim();
  const hardcover = String(book.hardcover_url || "").trim();
  // A title whose paperback is announced but not listed yet carries no Amazon
  // link and says so in its own specs: the row then reads "coming soon", with
  // nothing to click, rather than "none listed".
  const paperComingSoon = !amazon && /coming soon on amazon/i.test(String(book.specs || ""));
  // Paperbacks open the visitor's own Amazon store, built from the listing's own
  // ASIN: Amazon.com by default, amazon.in for India, and .co.uk / .ca / .com.au.
  // "Change country" lets the visitor switch store themselves.
  const { storeKey, choose } = useAmazonStore();
  const [storeOpen, setStoreOpen] = useState(false);
  const listing = amazonListing(book, storeKey);
  const paperHref = listing.url;
  const storeOf = (url) =>
    /amazon\.in\//i.test(url) ? "in" : /amazon\.com\//i.test(url) ? "us" : "";
  const kindleHref = storeOf(kindle) === storeKey ? kindle : "";
  // A title with no Kindle link on record still gets a working Kindle route:
  // a search on the visitor's own Amazon store, which claims nothing about an
  // edition the record does not hold.
  const storeMeta = AMAZON_STORES[storeKey] || AMAZON_STORES.us;
  const kindleSearch = `https://${storeMeta.host}/s?k=${encodeURIComponent(
    `${String(book.title || "").trim()} Kindle`
  )}`;
  // Every story has pages, so the reader opens for every title that is not a
  // printable colouring book — including one sold only as a paperback.
  const readAlongOff = coloring;
  // A printable activity sheet published for this story (Printable.related_book),
  // so the printable row can hand the visitor the actual sheet.
  const [printable, setPrintable] = useState(null);
  useEffect(() => {
    let cancelled = false;
    base44.entities.Printable.filter({ related_book: book.id, isPublished: true }, "sortOrder", 1)
      .then((rows) => {
        if (!cancelled) setPrintable((rows || [])[0] || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [book.id]);

  // A title that is announced but not yet on sale lists the editions it will
  // have and links to none of them: there is nothing to buy yet.
  if (book.coming_soon) {
    const paperDetail = [
      String(book.trimSize || "").trim(),
      Number(book.pageCount) > 0 ? `${book.pageCount} pages` : "",
    ]
      .filter(Boolean)
      .join(", ");
    return (
      <section aria-labelledby="formats-heading">
        <h2 id="formats-heading" className="font-display text-2xl font-extrabold text-foreground">
          Choose your format
        </h2>
        <p className="mt-1 text-muted-foreground">Both editions are being prepared.</p>
        <ul className="mt-4 rounded-2xl border border-border bg-card px-4 py-1 soft-shadow sm:px-6">
          <Row
            icon={BookMarked}
            name="Paperback"
            detail={`${paperDetail ? `${paperDetail}. ` : ""}Coming soon on Amazon.`}
          />
          <Row icon={Tablet} name="Kindle" detail="Kindle eBook edition. Coming soon on Amazon." />
        </ul>
      </section>
    );
  }

  return (
    <section aria-labelledby="formats-heading">
      <h2 id="formats-heading" className="font-display text-2xl font-extrabold text-foreground">
        Choose your format
      </h2>
      <p className="mt-1 text-muted-foreground">What you get, and exactly where each one is sold.</p>

      <ul className="mt-4 rounded-2xl border border-border bg-card px-4 py-1 soft-shadow sm:px-6">
        <Row
          icon={Headphones}
          name="Read-along on our site"
          detail={
            coloring
              ? "Not for this title — it is a printable colouring book."
              : book.readAlongEnabled === false
                ? "The full story in our reader. Narration isn't available for this title yet, so choose Read by Myself."

                : storeBuild
                  ? "The full story in our reader, with narration and word highlighting where the title has timing."
                  : `${digitalPriceOf(book) ? `${formatUsd(digitalPriceOf(book))} · ` : ""}the full story in our reader, with narration and word highlighting where the title has timing.`
          }
          action={
            readAlongOff ? null : (
              <Link to={readAlongPath(book)} className={`${ACTION} bg-primary text-primary-foreground hover:bg-primary/90`}>
                Read on this site
              </Link>
            )
          }
        />

        <Row
          icon={Printer}
          name="Printable pack (PDF)"
          detail={
            coloring
              ? "This title is a printable pack — download or print the PDF with the buttons at the top of this page."
              : printable
                ? "A printable activity sheet for this story, free to download as a PDF."
                : "No printable pack is published for this title."
          }
          action={
            !coloring && printable ? (
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <Link
                  to={`/printables/${printable.slug || printable.id}`}
                  className={`${ACTION} bg-primary text-primary-foreground hover:bg-primary/90`}
                >
                  Get the printable
                </Link>
                {printable.downloadUrl && (
                  <a
                    href={printable.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${ACTION} border border-primary/40 bg-primary/5 text-primary hover:bg-primary/10`}
                  >
                    <Printer className="h-4 w-4" /> Print the PDF
                  </a>
                )}
              </div>
            ) : null
          }
        />

        <Row
          icon={BookMarked}
          name="Paperback"
          detail={
            paperHref
              ? storeBuild
                ? "Sold and shipped by Amazon."
                : `Sold and shipped by Amazon — ${listing.store.label}${
                    paperbackPriceOf(book) ? `, ${formatUsd(paperbackPriceOf(book))}` : ""
                  }.`
              : paperComingSoon
                ? "Coming soon on Amazon."
                : "No paperback edition is listed for this title yet — the whole story is still here to read."
          }
          action={
            paperHref && !storeBuild ? (
              <div className="flex flex-col items-start gap-2 sm:items-end">
                {amazonButton(paperHref, `Buy the paperback on ${listing.store.label}`)}
                <button
                  type="button"
                  onClick={() => setStoreOpen((open) => !open)}
                  aria-expanded={storeOpen}
                  className="text-xs font-semibold text-primary underline underline-offset-2 hover:text-primary/80"
                >
                  Change country
                </button>
                {storeOpen && (
                  <div className="flex flex-wrap gap-1.5 sm:justify-end" aria-label="Choose your Amazon store">
                    {AMAZON_STORE_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          choose(key);
                          setStoreOpen(false);
                        }}
                        aria-pressed={key === storeKey}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          key === storeKey
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-foreground/80 hover:border-primary/40"
                        }`}
                      >
                        {AMAZON_STORES[key].label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : paperComingSoon || readAlongOff ? null : (
              <Link
                to={readAlongPath(book)}
                className={`${ACTION} bg-primary text-primary-foreground hover:bg-primary/90`}
              >
                Read on this site
              </Link>
            )
          }
        />

        <Row
          icon={BookIcon}
          name="Hardcover"
          detail={
            hardcover
              ? `Sold on ${amazonStore(hardcover)} — the hardcover edition.`
              : "No hardcover edition is listed for this title yet."
          }
          action={
            hardcover && !storeBuild
              ? amazonButton(hardcover, `Buy the hardcover on ${amazonStore(hardcover)}`)
              : null
          }
        />

        <Row
          icon={Tablet}
          name="Kindle"
          detail={
            kindle
              ? `Sold on ${amazonStore(kindle)} — the Kindle edition.`
              : `No Kindle link is recorded for this title yet — search ${storeMeta.label} for its Kindle edition.`
          }
          missing={kindle ? null : <ToConfirm>add this book's Amazon Kindle link</ToConfirm>}
          action={
            storeBuild
              ? null
              : kindleHref
                ? amazonButton(kindleHref, `Buy the Kindle edition on ${amazonStore(kindleHref)}`)
                : (
                  <a
                    href={kindleSearch}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${ACTION} border border-primary/40 bg-primary/5 text-primary hover:bg-primary/10`}
                  >
                    Search Kindle on {storeMeta.label} <ExternalLink className="h-4 w-4" />
                  </a>
                )
          }
        />
      </ul>

      {paperHref && (
        <p className="mt-3 text-sm text-muted-foreground">
          Paperbacks are sold and shipped by Amazon, not by us.
        </p>
      )}
      {/* Behind Admin > Site "Direct paperback fulfilment" (off by default):
          while Amazon fulfils orders the shipping offer is not printed. */}
      <PaperbackOffer />
      {storeBuild && <StoreBuildPriceNote className="mt-4" />}
    </section>
  );
}