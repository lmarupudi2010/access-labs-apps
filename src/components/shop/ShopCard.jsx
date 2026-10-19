import React from "react";
import { Star, ArrowRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { StarDisplay } from "@/components/reviews/StarRating";

// One product card on the Shop page. The Buy now button is a Gumroad overlay
// link — it only renders when buy_url is set, and the Shop page only lists
// products that have one. No ratings, sales counts or badges are shown.
export default function ShopCard({ product, featured = false, rating }) {
  const buy = String(product.buy_url || "").trim();
  const image = String(product.imageUrl || "").trim();
  const priceLabel = String(product.price_label || "").trim();

  return (
    <div
      className={`group relative rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full ${
        featured ? "lg:flex-row lg:items-stretch" : ""
      }`}
    >
      {featured && (
        <span className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-accent text-accent-foreground soft-shadow">
          <Star className="w-3.5 h-3.5 fill-accent-foreground" /> Best value
        </span>
      )}

      <div
        className={`relative bg-muted overflow-hidden ${
          featured ? "lg:w-1/2 aspect-square" : "aspect-square"
        }`}
      >
        {hasText(image) ? (
          <Image
            src={image}
            alt={product.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fittingType="fill"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-primary bg-gradient-to-br from-accent/20 via-primary/10 to-accent/10">
            <span className="font-display text-5xl font-extrabold text-primary/30">
              {hasText(String(product.category || "")) ? product.category[0] : "A"}
            </span>
          </div>
        )}
      </div>

      <div className={`p-5 md:p-6 flex flex-col flex-1 ${featured ? "lg:w-1/2 lg:justify-center" : ""}`}>
        {hasText(String(product.category || "")) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wide text-primary">
              {product.category}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wide text-foreground/50 border border-border rounded-full px-2 py-0.5">
              Expert-developed
            </span>
          </div>
        )}
        <h3
          className={`mt-1 font-bold text-foreground leading-tight ${
            featured ? "text-2xl md:text-3xl" : "text-lg"
          }`}
        >
          {product.title}
        </h3>
        {rating && rating.count > 0 && (
          <div className="mt-1.5 flex items-center gap-2">
            <StarDisplay value={rating.avg} />
            <span className="text-xs font-semibold text-muted-foreground">
              {rating.avg.toFixed(1)} · {rating.count} review{rating.count === 1 ? "" : "s"}
            </span>
          </div>
        )}
        {hasText(product.description) && (
          <p
            className={`mt-2 text-muted-foreground ${
              featured ? "text-base md:text-lg" : "text-sm line-clamp-3"
            }`}
          >
            {product.description}
          </p>
        )}

        <div className="mt-4 flex items-center gap-3 flex-wrap">
          {hasText(priceLabel) && (
            <span className="font-display text-xl font-extrabold text-foreground">
              {priceLabel}
            </span>
          )}
          {hasText(buy) && (
            <a
              className="gumroad-button inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              href={buy}
            >
              Buy now <ArrowRight className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}