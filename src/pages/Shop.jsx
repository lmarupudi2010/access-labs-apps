import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { applySeo } from "@/lib/seo";
import { Sparkles, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useGumroadOverlay from "@/hooks/useGumroadOverlay";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ShopCard from "@/components/shop/ShopCard";
import FreeChartSignup from "@/components/shop/FreeChartSignup";
import ShopTrustBand from "@/components/shop/ShopTrustBand";
import ShopBundleHero from "@/components/shop/ShopBundleHero";

import { hasText } from "@/lib/homeUtils";
import { useCheckoutReturn } from "@/hooks/useCheckoutReturn";

// Public Shop page: the whole published DigitalProduct catalogue (free printables
// and paid downloads), in sortOrder. Paid cards sell through Base44 Payments (or
// the product's own Gumroad link when it has one) and download once paid.
// The free-chart email section stays hidden until a free-chart URL is set.
export default function Shop() {
  React.useEffect(() => {
    applySeo({
      title: "Shop: eBooks, read-along editions & printables",
      description:
        "Instant downloads for ages 5 to 8: eBooks, read-along editions and printable activity packs, plus Read-Along Club membership.",
      path: "/Shop",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  // A buyer returning from Base44 Payments lands here with ?paid=1 — show the receipt toast.
  useCheckoutReturn();
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [ratings, setRatings] = useState({});
  const [stats, setStats] = useState(null);

  // The Gumroad overlay powers the Shop's Buy buttons. They are real links as well, so a
  // click still opens Gumroad checkout if the overlay never loads.
  useGumroadOverlay(products.map((p) => p.buy_url));

  // Load every published product, in the order the catalogue sets (sortOrder).
  useEffect(() => {
    let cancelled = false;
    base44.entities.DigitalProduct
      .filter({ isPublished: true }, { sort: "sortOrder", limit: 50 })
      .then((page) => {
        if (cancelled) return;
        setProducts(page.items || []);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadingProducts(false); });
    return () => { cancelled = true; };
  }, []);

  // Live credibility + content-volume numbers: per-product review ratings and
  // real catalog counts for the four-pillar hero. All from approved reviews
  // and published records — nothing fabricated.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [agg, books, safety, menus, printables] = await Promise.all([
        base44.entities.Review
          .aggregate({ query: { targetType: "DigitalProduct", isApproved: true }, groupBy: "targetId", avg: "rating" })
          .catch(() => null),
        base44.entities.Book.count({ isPublished: true }).catch(() => null),
        base44.entities.SafetyPrintable.count({ status: "published" }).catch(() => null),
        base44.entities.WeeklyMenu.count({ isPublished: true }).catch(() => null),
        base44.entities.Printable.count({ isPublished: true }).catch(() => null),
      ]);
      if (cancelled) return;
      const map = {};
      (((agg && agg.rows) || []) || []).forEach((r) => {
        if (r && r.targetId) {
          map[r.targetId] = { avg: typeof r.avg_rating === "number" ? r.avg_rating : 0, count: r.count || 0 };
        }
      });
      setRatings(map);
      setStats({
        books: typeof books === "number" ? books : 0,
        safety: typeof safety === "number" ? safety : 0,
        menus: typeof menus === "number" ? menus : 0,
        printables: typeof printables === "number" ? printables : 0,
      });
    })();
    return () => { cancelled = true; };
  }, []);

  const bundle = useMemo(
    () => products.find((p) => p.category === "Bundle" && hasText(String(p.buy_url || ""))) || null,
    [products]
  );

  if (loading) return <PageLoader />;

  const empty = !loadingProducts && products.length === 0;

  return (
    <PageShell setting={setting}>
      <section className="container-pad mx-auto max-w-pad pt-12 pb-8 md:pt-16 md:pb-10">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" /> Shop
          </span>
          <h1 className="mt-4 font-display text-3xl md:text-5xl font-extrabold text-foreground text-balance">
            Stories and printables that help kids grow
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Instant downloads for ages 5–8: eBooks, read-along editions and printable activity packs.
          </p>
        </div>
      </section>

      <section className="container-pad mx-auto max-w-pad pb-6">
        <ShopTrustBand setting={setting} />
      </section>

      <section className="container-pad mx-auto max-w-pad pb-10">
        <ShopBundleHero stats={stats} bundle={bundle} />
      </section>

      <section className="container-pad mx-auto max-w-pad pb-16">
        {loadingProducts ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
            Loading the shop…
          </div>
        ) : empty ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
            Nothing to show here right now — please check back later.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((p) => (
              <ShopCard key={p.id} product={p} rating={ratings[p.id]} />
            ))}
          </div>
        )}
      </section>

      <section className="container-pad mx-auto max-w-pad pb-16">
        <div className="rounded-3xl bg-card border border-border p-6 md:p-10 soft-shadow flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
              Read-Along Club
            </h2>
            <p className="mt-2 text-muted-foreground">
              One membership unlocks the read-along edition of every book, ad-free, plus a new printable every month.
            </p>
          </div>
          <Link
            to="/club"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            See the plans <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <FreeChartSignup />
    </PageShell>
  );
}