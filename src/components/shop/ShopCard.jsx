import React from "react";
import { Link } from "react-router-dom";
import { Download, Eye, FileText, Pencil, Printer, Star } from "lucide-react";
import DigitalBuyButton from "@/components/shared/DigitalBuyButton";
import AddToBasketButton from "@/components/basket/AddToBasketButton";
import RecordImage from "@/components/shared/RecordImage";
import { hasText } from "@/lib/homeUtils";
import { formatProductPrice, productCategoryLabel } from "@/lib/digitalProducts";
import { categoryLabel } from "@/lib/categoryLabels";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { StarDisplay } from "@/components/reviews/StarRating";
import { isFillable } from "@/lib/printableFill";
import MembershipIncludedNote from "@/components/shop/MembershipIncludedNote";
import { bundleSavings, includedInMembership } from "@/lib/shopPricing";
import { publicDownloadUrl } from "@/lib/downloadUrl";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// One card in the Shop grid.
//  · Free products keep the download + "Fill online" flow they have in the
//    printables catalogue.
//  · A paid product shows the control its status calls for (see DigitalBuyButton):
//    Buy through the app's own checkout when it is on sale, a download once the
//    buyer owns it, and a plain label while it is coming soon or still being built.
// A review average is shown only when approved reviews back it — no invented
// rating or review counters.
export default function ShopCard({ product, rating }) {
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();
  const priceLabel = formatProductPrice(product, currency);
  const storedCategory = productCategoryLabel(product);
  const category = categoryLabel(storedCategory);
  const isFree = product.isFree === true;
  // A coloring book is a printable: the card offers the file itself, never a read-along.
  const coloring = storedCategory.toLowerCase() === "coloring book";
  // A printable pack, kit or bundle is Family Plus; an eBook or a collection of
  // stories is Reader. One label per product.
  const includedLabel = /printable|bundle/i.test(storedCategory)
    ? "Included in Family Plus"
    : "Included in Reader";
  // A saving is quoted only when the parts really cost more bought separately.
  const savings = isFree ? null : bundleSavings(product);
  const membershipIncluded = includedInMembership(product);

  return (
    <div className="group relative rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full">
      <Link
        to={`/catalog/digital/${product.id}`}
        aria-label={`View ${product.title}`}
        className="relative block bg-muted overflow-hidden aspect-[3/4]"
      >
        <RecordImage
          record={product}
          title={product.title}
          icon={FileText}
          fit="contain"
        />
      </Link>

      <div className="p-5 md:p-6 flex flex-col flex-1">
        {product.is_featured && (
          <span className="mb-2 inline-flex w-fit items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-accent text-accent-foreground">
            <Star className="w-3.5 h-3.5 fill-accent-foreground" /> Best value
          </span>
        )}

        {hasText(category) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wide text-primary bg-primary/10 rounded-full px-2.5 py-1">
              {category}
            </span>
          </div>
        )}

        {(membershipIncluded || (savings && !storeBuild)) && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {membershipIncluded && <MembershipIncludedNote label={includedLabel} />}
            {savings && !storeBuild && (
              <span className="text-[11px] font-bold text-muted-foreground">
                Save ${savings.saveUsd.toFixed(2)} ({savings.savePct}%) on the single price
              </span>
            )}
          </div>
        )}

        <h3 className="mt-2 font-bold text-foreground leading-tight text-lg">
          <Link to={`/catalog/digital/${product.id}`} className="hover:text-primary transition-colors">
            {product.title}
          </Link>
        </h3>

        {product.page_previews?.length > 0 && (
          <Link
            to={`/catalog/digital/${product.id}`}
            className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
          >
            <Eye className="w-3.5 h-3.5" /> See all {product.page_previews.length} pages
          </Link>
        )}

        {rating && rating.count > 0 && (
          <div className="mt-1.5 flex items-center gap-2">
            <StarDisplay value={rating.avg} />
            <span className="text-xs font-semibold text-muted-foreground">
              {rating.avg.toFixed(1)} · {rating.count} review{rating.count === 1 ? "" : "s"}
            </span>
          </div>
        )}

        {hasText(product.description) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-3 flex-1">{product.description}</p>
        )}

        <div className="mt-4 flex items-center gap-3 flex-wrap">
          {storeBuild ? (
            !isFree && <StoreBuildPriceNote />
          ) : (
            hasText(priceLabel) && (
              <span className="font-display text-xl font-extrabold text-foreground">{priceLabel}</span>
            )
          )}

          {isFree ? (
            <>
              {hasText(product.downloadUrl) ? (
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={publicDownloadUrl(product.downloadUrl)}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-semibold hover:bg-accent/90 transition-colors"
                  >
                    <Download className="w-4 h-4" /> {coloring ? "Download PDF" : "Get It Free"}
                  </a>
                  {coloring && (
                    <a
                      href={publicDownloadUrl(product.downloadUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Opens the PDF ready to print"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card border border-border text-foreground text-sm font-semibold hover:border-primary/40 transition-colors"
                    >
                      <Printer className="w-4 h-4" /> Print
                    </a>
                  )}
                </div>
              ) : (
                <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-muted-foreground text-sm font-semibold cursor-not-allowed">
                  Coming Soon
                </span>
              )}
              {isFillable(product) && (
                <Link
                  to={`/fill-printable/${product.id}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary text-sm font-semibold hover:bg-primary/10 transition-colors"
                >
                  <Pencil className="w-4 h-4" /> Fill online
                </Link>
              )}
            </>
          ) : (
            <>
              <DigitalBuyButton product={product} />
              {!storeBuild && product.status === "on_sale" && !hasText(product.buy_url) && (
                <AddToBasketButton
                  item={{
                    kind: "product",
                    id: product.id,
                    title: product.title,
                    unitPrice: Number(product.price_usd) > 0 ? Number(product.price_usd) : 0,
                    imageUrl: product.imageUrl || "",
                    href: `/catalog/digital/${product.id}`,
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}