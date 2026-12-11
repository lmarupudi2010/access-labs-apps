import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Headphones, Printer, BookMarked, ExternalLink } from "lucide-react";
import { base44 } from "@/api/base44Client";
import useAmazonStore from "@/hooks/useAmazonStore";
import { AMAZON_STORES, AMAZON_STORE_KEYS, amazonListing, amazonMarketplace } from "@/lib/bookPricing";
import { digitalPriceOf, formatUsd, paperbackPriceOf } from "@/lib/bookPrices";
import { hasReadAlong, readAlongPath } from "@/lib/bookFilters";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import { isStoryType } from "@/lib/bookType";
import { columnForPrintable } from "@/lib/freePrintableColumns";
import PaperbackOffer from "@/components/books/PaperbackOffer";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

const ROW = "flex flex-col gap-2 border-b border-border py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6";
const ACTION = "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold min-h-[44px]";

function Row({ icon: Icon, name, detail, action }) {
  return (
    <li className={ROW}>
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-bold text-foreground">
          <Icon className="h-4 w-4 text-primary" /> {name}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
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

// Where each format of this title is bought. Only a format the record really has
// is listed: a link for the paperback, hardcover or Kindle edition, or a
// printable published for this story. A format with nothing recorded is left
// out entirely rather than described as missing.
export default function BookFormats({ book }) {
  const storeBuild = useStoreBuild();
  const story = isStoryType(book);
  const kindle = String(book.kindle_url || "").trim();
  const hardcover = String(book.hardcover_url || "").trim();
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
  // A printable activity sheet published for this story (Printable.related_book),
  // so the printable row can hand the visitor the actual sheet.
  const [printable, setPrintable] = useState(null);
  useEffect(() => {
    let cancelled = false;
    if (!story) {
      setPrintable(null);
      return () => {
        cancelled = true;
      };
    }
    base44.entities.Printable.filter({ related_book: book.id, isPublished: true }, "sortOrder", 20)
      .then((rows) => {
        const list = rows?.items || rows || [];
        if (!cancelled) setPrintable(list.find((row) => columnForPrintable(row)) || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [book.id, story]);

  // A title that is announced but not yet on sale lists no formats: the page's
  // own coming-soon panel explains where it stands.
  if (book.coming_soon) return null;

  const rows = [];

  // The site's own read-along row is listed only for a title that carries the
  // read-along edition URL — never for one that only carries the flag.
  if (story && hasReadAlong(book)) {
    const digital = digitalPriceOf(book);
    rows.push(
      <Row
        key="read-along"
        icon={Headphones}
        name="Read-along on our site"
        detail={
          book.readAlongEnabled === false
            ? "The full book in our reader, read at your own pace."
            : storeBuild
              ? "The full book in our reader, with narration and word highlighting where the title has timing."
              : `${digital ? `${formatUsd(digital)} · ` : ""}the full book in our reader, with narration and word highlighting where the title has timing.`
        }
        action={
          <Link to={readAlongPath(book)} className={`${ACTION} bg-primary text-primary-foreground hover:bg-primary/90`}>
            Read on this site
          </Link>
        }
      />
    );
  }

  if (printable) {
    rows.push(
      <Row
        key="printable"
        icon={Printer}
        name="Printable activity sheet (PDF)"
        detail="A printable activity sheet for this book, as a PDF. Family Plus members print it all; everyone can see the sample pages."
        action={
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <Link
              to={`/printables/${printable.slug || printable.id}`}
              className={`${ACTION} bg-primary text-primary-foreground hover:bg-primary/90`}
            >
              Get the printable
            </Link>
            <ProtectedDownloadButton
              kind="printable"
              id={printable.id}
              title={printable.title}
              label="Print the PDF"
              icon={<Printer className="h-4 w-4" />}
              className={`${ACTION} border border-primary/40 bg-primary/5 text-primary hover:bg-primary/10 disabled:opacity-60`}
            />
          </div>
        }
      />
    );
  }

  if (paperHref) {
    rows.push(
      <Row
        key="paperback"
        icon={BookMarked}
        name="Paperback"
        detail={
          storeBuild
            ? "Sold and shipped by Amazon."
            : `Sold and shipped by Amazon — ${listing.store.label}${
                paperbackPriceOf(book) ? `, ${formatUsd(paperbackPriceOf(book))}` : ""
              }.`
        }
        action={
          !storeBuild ? (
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
          ) : null
        }
      />
    );
  }

  if (hardcover) {
    rows.push(
      <Row
        key="hardcover"
        icon={BookMarked}
        name="Hardcover"
        detail={`Sold on ${amazonStore(hardcover)} — the hardcover edition.`}
        action={
          !storeBuild ? amazonButton(hardcover, `Buy the hardcover on ${amazonStore(hardcover)}`) : null
        }
      />
    );
  }

  if (kindle) {
    rows.push(
      <Row
        key="kindle"
        icon={Headphones}
        name="Kindle"
        detail={`Sold on ${amazonStore(kindle)} — the Kindle edition.`}
        action={
          !storeBuild ? (
            <a
              href={kindleHref || kindle}
              target="_blank"
              rel="noopener noreferrer"
              className={`${ACTION} border border-primary/40 bg-primary/5 text-primary hover:bg-primary/10`}
            >
              Buy the Kindle edition on {amazonStore(kindle)} <ExternalLink className="h-4 w-4" />
            </a>
          ) : null
        }
      />
    );
  }

  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="formats-heading">
      <h2 id="formats-heading" className="font-display text-2xl font-extrabold text-foreground">
        Choose your format
      </h2>
      <p className="mt-1 text-muted-foreground">What you get, and exactly where each one is sold.</p>

      <ul className="mt-4 rounded-2xl border border-border bg-card px-4 py-1 soft-shadow sm:px-6">{rows}</ul>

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