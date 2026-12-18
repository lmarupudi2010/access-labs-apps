import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { digitalPriceOf } from "@/lib/bookPrices";

// The "was" price of a Book Collection, summed from the prices of the stories it
// really contains: the series' published books, each at its own digital price,
// the way the Amazing Me bundle sums its volumes. Nothing is estimated, so a
// collection whose stories cannot all be priced has no "was" price at all and
// its page shows no saving.
//
// Returns undefined for a product this rule does not cover, so the record's own
// stored comparison price keeps working there.
export default function useCollectionWasPrice(product) {
  const slug = String(product?.series_slug || "").trim();
  const applies = product?.category === "Book Collection" && Boolean(slug);
  const [wasUsd, setWasUsd] = useState(null);

  useEffect(() => {
    if (!applies) {
      setWasUsd(null);
      return undefined;
    }
    let cancelled = false;
    setWasUsd(null);
    (async () => {
      const series = await base44.entities.Series.filter({ slug }, { limit: 1 });
      const seriesId = (series?.items || [])[0]?.id;
      if (!seriesId || cancelled) return;
      const page = await base44.entities.Book.filter(
        { series: seriesId, isPublished: true },
        { limit: 200 }
      );
      const prices = (page?.items || []).map(digitalPriceOf);
      if (prices.length < 2 || prices.some((price) => !price)) return;
      const total = Math.round(prices.reduce((sum, price) => sum + price, 0) * 100) / 100;
      if (!cancelled) setWasUsd(total);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [applies, slug]);

  return applies ? wasUsd : undefined;
}