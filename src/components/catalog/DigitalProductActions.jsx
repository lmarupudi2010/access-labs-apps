import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Loader2, Pencil, Wrench, Printer } from "lucide-react";
import ColoringPagePicker from "@/components/books/ColoringPagePicker";
import { isFillable } from "@/lib/printableFill";
import { formatProductPrice, isFreeProduct } from "@/lib/digitalProducts";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import NotifyMeLink from "@/components/catalog/NotifyMeLink";
import { isOwnSiteHref, productCheckoutHref } from "@/lib/checkoutLinks";
import { fileForViewing, recordHasFile, useDownloadableIds } from "@/lib/protectedDownloads";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import RateInvite from "@/components/reviews/RateInvite";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// The controls for a digital product, used by both the catalogue card and the product page:
// a download the server hands over only to a buyer, a member whose plan includes it, or an
// admin (everyone else gets the sample pages), a Buy button that opens the app's own checkout, a coming-soon label with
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerPdf, setPickerPdf] = useState("");
  const [pickerLoading, setPickerLoading] = useState(false);
  const downloadableIds = useDownloadableIds("digital");
  const free = isFreeProduct(product);
  const onSale = product?.status === "on_sale";
  const buildPending = product?.status === "build_pending";
  const comingSoon = !free && !onSale && !buildPending;
  const hasDownload = recordHasFile("digital", product, downloadableIds);
  // A buy_url that points back at this site's own checkout is not an outside shop: the
  // Buy control is built from the record id and opens in this tab.
  const storedBuyUrl = String(product?.buy_url || "").trim();
  const external = isOwnSiteHref(storedBuyUrl) ? "" : storedBuyUrl;
  const coloring = String(product?.category || "").trim().toLowerCase() === "coloring book";

  // The nudge shown on the product page once a free download has been taken.
  const invite =
    inviteAfterDownload && downloaded ? (
      <div className="mt-1 w-full rounded-xl border border-border bg-muted/40 px-4 py-3">
        <p className="text-sm text-foreground/80">Hope it's useful! Tell other families how it went.</p>
        <RateInvite label="Rate this product" className="mt-1" />
      </div>
    ) : null;

  // The page chooser works from the whole PDF for an entitled visitor and from
  // the sample pages for everyone else.
  const openPicker = async () => {
    if (pickerLoading) return;
    if (!pickerPdf) {
      setPickerLoading(true);
      try {
        const file = await fileForViewing("digital", product.id);
        setPickerPdf(file.url || "");
      } finally {
        setPickerLoading(false);
      }
    }
    setPickerOpen(true);
  };

  // A coloring book is a printable: download it, or choose the pages and print
  // them — there is nothing to read aloud. The page chooser opens on the click,
  // and the print dialog follows straight away.
  if (coloring && free && hasDownload) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ProtectedDownloadButton
            kind="digital"
            id={product.id}
            title={product.title}
            label="Download PDF"
            onAllowed={() => setDownloaded(true)}
            className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors`}
          />
          <button
            type="button"
            onClick={openPicker}
            disabled={pickerLoading}
            title="Choose the pages, then print"
            className={`${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card border border-border text-foreground text-sm font-semibold hover:border-primary/40 disabled:opacity-60 transition-colors`}
          >
            {pickerLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />} Print
          </button>
          <Link
            to="/printing-help"
            className="inline-flex items-center gap-1 px-1 text-sm font-semibold text-primary underline underline-offset-4 hover:no-underline"
          >
            Printing help
          </Link>
        </div>
        {invite}
        <ColoringPagePicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          pdfUrl={pickerPdf}
          title={product.title}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {hasDownload && (
          <ProtectedDownloadButton
            kind="digital"
            id={product.id}
            title={product.title}
            label="Download"
            onAllowed={() => setDownloaded(true)}
            icon={<Download className="w-4 h-4" />}
            className={
              free
                ? `${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-semibold hover:bg-accent/90 disabled:opacity-60 transition-colors`
                : `${ACTION} inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-card text-foreground text-sm font-semibold hover:border-primary/40 disabled:opacity-60 transition-colors`
            }
          />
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