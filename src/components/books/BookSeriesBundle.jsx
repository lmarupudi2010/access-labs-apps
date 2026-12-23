import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Layers, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { formatUsd } from "@/lib/bookPricing";
import { bundleSavings, bundleStoryCount } from "@/lib/shopPricing";

const asArray = (value) => (Array.isArray(value) ? value : value?.items || []);

// A book's volume as a number. Some records carry the number itself, others the
// id of that volume in the series' own volume list, so both are resolved here
// and a bundle is matched by the same number either way.
function volumeOf(book, series) {
  const direct = Number(book?.volume);
  if (Number.isFinite(direct) && direct > 0) return direct;
  const list = Array.isArray(series?.books) ? series.books : [];
  const index = list.indexOf(String(book?.volume));
  return index >= 0 ? index + 1 : null;
}

// The bundle that contains this book. The story count, the "was" total and the
// saving all come from src/lib/shopPricing — the same arithmetic the Shop and the
// series page use — so one volume can never be quoted two different savings.
export default function BookSeriesBundle({ book }) {
  const seriesRef = String(book?.series || "").trim();
  const [offer, setOffer] = useState(null);

  useEffect(() => {
    if (!seriesRef) return;
    let cancelled = false;
    (async () => {
      let series = await base44.entities.Series.get(seriesRef).catch(() => null);
      if (!series) series = asArray(await base44.entities.Series.filter({ slug: seriesRef }, { limit: 1 }).catch(() => []))[0];
      if (!series || cancelled) return;

      const [books, products] = await Promise.all([
        base44.entities.Book.filter({ series: seriesRef, isPublished: true }, { limit: 300 }).catch(() => []),
        base44.entities.DigitalProduct.filter({ isPublished: true }, { limit: 200 }).catch(() => []),
      ]);
      if (cancelled) return;

      const bundles = asArray(products).filter(
        (p) =>
          p.status === "on_sale" &&
          typeof p.title === "string" &&
          p.title.startsWith(`${series.name} `)
      );
      const volume = volumeOf(book, series);
      const forVolume = bundles.filter(
        (b) => Array.isArray(b.unlock_volumes) && b.unlock_volumes.includes(volume)
      );
      const complete = bundles.filter(
        (b) => !Array.isArray(b.unlock_volumes) || b.unlock_volumes.length === 0
      );
      const bundle = forVolume[0] || complete[0];
      if (!bundle) return;

      const volumes = Array.isArray(bundle.unlock_volumes) ? bundle.unlock_volumes : [];
      const inside = volumes.length
        ? asArray(books).filter((b) => volumes.includes(volumeOf(b, series)))
        : asArray(books);
      setOffer({ bundle, count: inside.length, books: inside });
    })();
    return () => {
      cancelled = true;
    };
  }, [seriesRef, book?.volume]);

  if (!offer || offer.count < 2) return null;

  const { bundle } = offer;
  // The stories of this volume, so the "bought one at a time" total is the sum of
  // the prices they actually sell at — never a flat price per story.
  const savings = bundleSavings(bundle, null, offer.books);
  if (!savings) return null;
  const stories = bundleStoryCount(bundle);

  return (
    <section aria-labelledby="bundle-heading" className="rounded-2xl border border-primary/25 bg-secondary/50 p-5 sm:p-6">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
        <Layers className="h-3.5 w-3.5" /> Part of a bundle
      </span>
      <h2 id="bundle-heading" className="mt-3 font-display text-xl font-extrabold text-foreground">
        {bundle.title}
      </h2>
      <p className="mt-2 text-foreground/80">
        {stories} read-along stories for <strong>{formatUsd(Number(bundle.price_usd))}</strong>. Bought
        one at a time they come to {formatUsd(savings.total)} — you save{" "}
        <strong>{formatUsd(savings.saveUsd)}</strong>.
      </p>
      <Link
        to={`/catalog/digital/${bundle.id}`}
        className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
      >
        See the bundle <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}