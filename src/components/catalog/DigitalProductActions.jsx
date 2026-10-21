import React from "react";
import { Link } from "react-router-dom";
import { Download, Pencil } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import { isFillable } from "@/lib/printableFill";
import { formatUsd, isFreeProduct } from "@/lib/digitalProducts";
import NotifyMeLink from "@/components/catalog/NotifyMeLink";

// The controls for a digital product, used by both the catalogue card and the
// product page: free download, Gumroad buy (overlay checkout) or coming-soon + notify.
// On a phone each control fills the card's width, so it is a comfortable tap target.
const ACTION = "w-full sm:w-auto justify-center min-h-[44px]";

export default function DigitalProductActions({ product }) {
  const free = isFreeProduct(product);
  const buyable = product?.status === "on_sale" && hasText(product?.buy_url);
  const comingSoon = !free && !buyable;
  const hasDownload = hasText(product?.downloadUrl);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {free && hasDownload && (
          <a
            href={product.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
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

        {buyable && (
          <a
            href={product.buy_url}
            target="_blank"
            rel="noopener"
            data-gumroad-overlay-checkout="true"
            data-testid="buy-button"
            className={`${ACTION} gumroad-button inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors`}
          >
            Buy – {formatUsd(product.price_usd)}
          </a>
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
    </div>
  );
}