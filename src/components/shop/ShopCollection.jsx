import React from "react";
import ShopCollectionCard from "@/components/shop/ShopCollectionCard";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { formatProductPrice, productCategoryLabel } from "@/lib/digitalProducts";
import { categoryLabel } from "@/lib/categoryLabels";
import { formatDigitalPrice, isBookFree } from "@/lib/bookPricing";

// One curated shelf in the Shop: a short heading, a line of context, and the
// relevant coloring packs and stories pulled from the live catalogue.
export default function ShopCollection({ collection }) {
  const currency = useVisitorCurrency();

  const cardFor = ({ kind, book, product }) => {
    if (kind === "product") {
      return (
        <ShopCollectionCard
          key={`product-${product.id}`}
          to={`/Catalog/Digital/${product.id}`}
          image={product.imageUrl}
          title={product.title}
          kicker={categoryLabel(productCategoryLabel(product))}
          price={product.status === "free" ? "Free" : formatProductPrice(product, currency)}
          kind="product"
        />
      );
    }
    return (
      <ShopCollectionCard
        key={`book-${book.id}`}
        to={book.slug ? `/books/${book.slug}` : `/Catalog/Books/${book.id}`}
        image={book.coverImageUrl}
        title={book.title}
        kicker={book.category || "Story"}
        price={isBookFree(book) ? "Free" : formatDigitalPrice(book, currency)}
        kind="book"
      />
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
            {collection.title}
          </h2>
          <p className="mt-1.5 text-sm md:text-base text-muted-foreground max-w-xl">
            {collection.blurb}
          </p>
        </div>
        <span className="text-xs font-bold text-primary">
          {collection.items.length} pick{collection.items.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {collection.items.map(cardFor)}
      </div>
    </div>
  );
}