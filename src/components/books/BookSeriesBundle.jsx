import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Layers, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { digitalPrice, formatInr, formatUsd } from "@/lib/bookPricing";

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

// The bundle that contains this book, with the saving worked out from the
// single-copy prices of the stories inside it — never from a stored "was" figure.
export default function BookSeriesBundle({ book }) {
  const currency = useVisitorCurrency();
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
      setOffer({ bundle, count: inside.length, stories: inside });
    })();
    return () => {
      cancelled = true;
    };
  }, [seriesRef, book?.volume]);

  if (!offer || offer.count < 2) return null;

  const { bundle, count, stories } = offer;
  const inr = currency === "INR" && Number.isFinite(Number(bundle.price_inr));
  const unit = inr ? "inr" : "usd";
  const bundlePrice = inr ? Number(bundle.price_inr) : Number(bundle.price_usd);
  const singles = stories.reduce((total, b) => total + digitalPrice(b)[unit], 0);
  const saving = singles - bundlePrice;
  if (!Number.isFinite(bundlePrice) || !(saving > 0.01)) return null;

  // The stories inside a bundle are not all the same price, so a single
  // "at $X each" figure is only claimed when every one of them really is.
  const prices = new Set(stories.map((b) => digitalPrice(b)[unit]));
  const eachPrice = prices.size === 1 ? [...prices][0] : null;

  const money = (value) => (inr ? formatInr(value) : formatUsd(value));

  return (
    <section aria-labelledby="bundle-heading" className="rounded-2xl border border-primary/25 bg-secondary/50 p-5 sm:p-6">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
        <Layers className="h-3.5 w-3.5" /> Part of a bundle
      </span>
      <h2 id="bundle-heading" className="mt-3 font-display text-xl font-extrabold text-foreground">
        {bundle.title}
      </h2>
      <p className="mt-2 text-foreground/80">
        {count} read-along stories for <strong>{money(bundlePrice)}</strong>.{" "}
        {eachPrice != null
          ? `Bought one at a time at ${money(eachPrice)} each they come to ${money(singles)}`
          : `Bought one at a time they come to ${money(singles)}`}{" "}
        — you save <strong>{money(saving)}</strong>.
      </p>
      <Link
        to={`/Catalog/Digital/${bundle.id}`}
        className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
      >
        See the bundle <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}