import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { applySeo } from "@/lib/seo";
import { Sparkles, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ShopCard from "@/components/shop/ShopCard";
import FreeChartSignup from "@/components/shop/FreeChartSignup";
import ShopTrustBand from "@/components/shop/ShopTrustBand";
import ShopBundleHero from "@/components/shop/ShopBundleHero";
import ShopCollection from "@/components/shop/ShopCollection";
import { buildShopCollections } from "@/lib/shopCollections";

import { hasText } from "@/lib/homeUtils";
import { fetchCatalogCounts } from "@/lib/catalogCounts";
import { useCheckoutReturn } from "@/hooks/useCheckoutReturn";

// Public Shop page: the whole published DigitalProduct catalogue (free printables
// and paid downloads), in sortOrder. Paid cards sell through Base44 Payments — the
// store's only checkout — and download once paid.
// The free-chart email section stays hidden until a free-chart URL is set.
export default function Shop() {
  React.useEffect(() => {
    applySeo({
      title: "Shop: eBooks, read-along editions & printables",
      description:
        "Instant downloads for ages 5 to 8: eBooks, read-along editions and printable activity packs, plus a read-along membership.",
      path: "/Shop",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  // A buyer returning from Base44 Payments lands here with ?paid=1 — show the receipt toast.
  useCheckoutReturn();
  const [products, setProducts] = useState([]);
  const [books, setBooks] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [ratings, setRatings] = useState({});
  const [stats, setStats] = useState(null);

  // Load every published product, in the order the catalogue sets (sortOrder).
  // The list is paged by the server, so keep asking for the next page until the
  // whole catalogue is in — otherwise products past the first page never show.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const items = [];
        let cursor = null;
        do {
          const page = await base44.entities.DigitalProduct.filter(
            { isPublished: true },
            { sort: "sortOrder", limit: 200, ...(cursor ? { cursor } : {}) }
          );
          items.push(...(page.items || []));
          cursor = page.next_cursor || null;
        } while (cursor && !cancelled);
        if (!cancelled) setProducts(items);
      } catch {
        // leave the list as it is
      } finally {
        if (!cancelled) setLoadingProducts(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Published stories, so the curated shelves below can hold books beside the
  // coloring packs. Paged like the product list — nothing is cut off.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const items = [];
        let cursor = null;
        do {
          const page = await base44.entities.Book.filter(
            { isPublished: true },
            { sort: "sortOrder", limit: 200, ...(cursor ? { cursor } : {}) }
          );
          items.push(...(page.items || []));
          cursor = page.next_cursor || null;
        } while (cursor && !cancelled);
        if (!cancelled) setBooks(items);
      } catch {
        // the shelves then simply show the coloring packs
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Live credibility + content-volume numbers: per-product review ratings and
  // real catalog counts for the four-pillar hero. All from approved reviews
  // and published records — nothing fabricated.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [agg, counts] = await Promise.all([
        base44.entities.Review
          .aggregate({ query: { targetType: "DigitalProduct", status: "approved" }, groupBy: "targetId", avg: "rating" })
          .catch(() => null),
        fetchCatalogCounts(),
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
        books: counts.stories,
        safety: counts.safety,
        menus: counts.menus,
        printables: counts.printables,
      });
    })();
    return () => { cancelled = true; };
  }, []);

  const bundle = useMemo(
    () => products.find((p) => p.category === "Bundle" && hasText(String(p.buy_url || ""))) || null,
    [products]
  );

  // The bundle shown in the hero block above is not repeated in the grid — one
  // product, one card. Everything else renders once, keyed by its record id.
  const gridProducts = useMemo(
    () => products.filter((p) => !bundle || p.id !== bundle.id),
    [products, bundle]
  );

  // The two curated shelves (Holiday Favorites, Safety Essentials) — relevance is
  // read from the live catalogue, so a newly published story or pack joins on its own.
  const collections = useMemo(
    () => buildShopCollections({ books, products: gridProducts }),
    [books, gridProducts]
  );

  if (loading) return <PageLoader />;

  const empty = !loadingProducts && gridProducts.length === 0;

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

      {collections.map((collection) => (
        <section key={collection.key} className="container-pad mx-auto max-w-pad pb-12">
          <ShopCollection collection={collection} />
        </section>
      ))}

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
            {gridProducts.map((p) => (
              <ShopCard key={p.id} product={p} rating={ratings[p.id]} />
            ))}
          </div>
        )}
      </section>

      <section className="container-pad mx-auto max-w-pad pb-16">
        <div className="rounded-3xl bg-card border border-border p-6 md:p-10 soft-shadow flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
              Read-along membership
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