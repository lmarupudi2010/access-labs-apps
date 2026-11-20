import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { BOOK_PRICES } from "@/lib/bookPricing";

// The price a single eBook is quoted at anywhere the membership is compared
// against it. It comes from the book records themselves — the lowest price a
// published, paid book is actually sold at — so no surface can quote a price
// the catalogue does not hold. The standard price stands in only while the
// records are still loading, or if the catalogue has no paid book at all.
export default function useSingleBookPrice() {
  const [price, setPrice] = useState(BOOK_PRICES.digital.usd);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book
      .filter({ isPublished: true }, "price", 500)
      .then((rows) => {
        if (cancelled) return;
        const paid = (rows || [])
          .filter((b) => b?.isFree !== true)
          .map((b) => Number(b?.price))
          .filter((n) => Number.isFinite(n) && n > 0);
        if (paid.length) setPrice(Math.min(...paid));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return price;
}