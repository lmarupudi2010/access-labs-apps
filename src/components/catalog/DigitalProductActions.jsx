import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Pencil, Wrench, Printer, Loader2 } from "lucide-react";
import { printPdfPages } from "@/lib/printColoringPdf";
import { hasText } from "@/lib/homeUtils";
import { isFillable } from "@/lib/printableFill";
import { formatProductPrice, isFreeProduct } from "@/lib/digitalProducts";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import NotifyMeLink from "@/components/catalog/NotifyMeLink";
import { productCheckoutHref } from "@/lib/checkoutLinks";
import RateInvite from "@/components/reviews/RateInvite";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// The controls for a digital product, used by both the catalogue card and the product page:
// a free download, a Buy button that opens the app's own checkout, a coming-soon label with
// the notify-me form, or a plain "Product build pending" label.
// A product marked on_sale is always buyable — the button is built from the record's id, so
// there is no stored checkout link to keep in step. A record that still carries an external
// buy_url keeps working as an optional override.
// On a phone each control fills the card's width, so it is a comfortable tap target.
const ACTION = "w-full sm:w-auto justify-center min-h-[44px]";

export default function DigitalProductActions({ product, inviteAfterDownload = false }) {
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();
  const priceLabel = formatProductPrice(product, currency);
  const [downloaded, setDownloaded] = useState(false);
  const [printing, setPrinting] = useState(false);
  const free = isFreeProduct(product);
  const onSale = product?.status === "on_sale";
  const buildPending = product?.status === "build_pending";
  const comingSoon = !free && !onSale && !buildPending;
  const hasDownload = hasText(product?.downloadUrl);
  const external = String(product?.buy_url || "").trim();
  const coloring = String(product?.category || "").trim().toLowerCase() === "coloring book";

  // The nudge shown on the product page once a free download has been taken.
  const invite =
    inviteAfterDownload && downloaded ? (
      <div className="mt-1 w-full rounded-xl border border-border bg-muted/40 px-4 py-3">
        <p className="text-sm text-foreground/80">Hope it's useful! Tell other families how it went.</p>
        <RateInvite label="Rate this product" className="mt-1" />
      </div>
    ) : null;

  // A coloring book is a printable: download it or print it — there is nothing to
  // read aloud. Printing opens the print dialog at the first colouring page; if
  // the pages cannot be prepared the PDF is opened instead.
  const handlePrint = async () => {
    if (printing) return;
    setPrinting(true);
    try {
      await printPdfPages(product.downloadUrl);
      setDownloaded(true);
    } catch {
      window.open(product.downloadUrl, "_blank", "noopener,noreferrer");
    } finally {
      setPrinting(false);
    }
  };

  if (coloring && free && hasDownload) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={product.downloadUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setDownloaded(true)}
            className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors`}
          >
            <Download className="w-4 h-4" /> Download PDF
          </a>
          <button
            type="button"
            onClick={handlePrint}
            disabled={printing}
            aria-busy={printing}
            title="Opens the print dialog at the first colouring page"
            className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card border border-border text-foreground text-sm font-semibold hover:border-primary/40 transition-colors disabled:cursor-wait`}
          >
            {printing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
            {printing ? "Preparing…" : "Print"}
          </button>
        </div>
        {invite}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {free && hasDownload && (
          <a
            href={product.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setDownloaded(true)}
            className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-semibold hover:bg-accent/90 transition-colors`}
          >
            <Download className="w-4 h-4" /> Get It Free
          </a>
        )}
        {free && isFillable(product) && (
          <Link
            to={`/fill-printable/${product.id}`}
            className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary text-sm font-semibold hover:bg-primary/10 transition-colors`}
          >
            <Pencil className="w-4 h-4" /> Fill online
          </Link>
        )}

        {storeBuild
          ? !free && <StoreBuildPriceNote />
          : onSale &&
            (external ? (
              <a
                href={external}
                target="_blank"
                rel="noopener"
                data-testid="buy-button"
                className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors`}
              >
                Buy – {priceLabel}
              </a>
            ) : (
              <Link
                to={productCheckoutHref(product.id)}
                data-testid="buy-button"
                className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors`}
              >
                Buy – {priceLabel}
              </Link>
            ))}

        {buildPending && (
          <span
            aria-disabled="true"
            className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-muted-foreground text-sm font-semibold cursor-not-allowed`}
          >
            <Wrench className="w-4 h-4" /> Product build pending
          </span>
        )}

        {comingSoon && (
          <span
            aria-disabled="true"
            className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-muted-foreground text-sm font-semibold cursor-not-allowed`}
          >
            Coming soon
          </span>
        )}
      </div>

      {comingSoon && <NotifyMeLink productTitle={product.title} />}
      {invite}
    </div>
  );
}