import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { applySeo } from "@/lib/seo";
import { Sparkles, ArrowRight, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import AgeBandSignup from "@/components/newsletter/AgeBandSignup";
import ShopTrustBand from "@/components/shop/ShopTrustBand";
import ShopBundleHero from "@/components/shop/ShopBundleHero";
import ShopGroupSection from "@/components/shop/ShopGroupSection";
import OccasionRow from "@/components/shop/OccasionRow";
import ToConfirmNote from "@/components/shared/ToConfirmNote";
import { groupShop } from "@/lib/shopGroups";
import { CACHE_KEYS, loadOnce, withRetry } from "@/lib/visitCache";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { isRestrictedBook } from "@/lib/restrictedBooks";
import LoadError from "@/components/shared/LoadError";

import { hasText } from "@/lib/homeUtils";
import { fetchCatalogCounts } from "@/lib/catalogCounts";
import { useCheckoutReturn } from "@/hooks/useCheckoutReturn";
import usePlans from "@/hooks/usePlans";

// Public Shop page: the whole published DigitalProduct catalogue (free printables
// and paid downloads), in sortOrder. Paid cards sell through Base44 Payments — the
// store's only checkout — and download once paid.
// The free-chart email section stays hidden until a free-chart URL is set.
export default function Shop() {
  React.useEffect(() => {
    applySeo({
      title: "Shop: eBooks, read-along editions & printables",
      description:
        "Instant downloads for families: eBooks, read-along editions, book collections and printable activity packs, plus a read-along membership.",
      path: "/shop",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  // A buyer returning from Base44 Payments lands here with ?paid=1 — show the receipt toast.
  useCheckoutReturn();
  // The one membership the shop points at — the paid Family plan, read live so
  // its name, price and inclusions never drift from the club page.
  const { plans: membershipPlans } = usePlans();
  // The two paid plans, read live: Reader is the read-along library, Family Plus
  // adds the printables. The Shop block names both, never just one.
  const readerPlan = membershipPlans.find((p) => !p.isFree && !p.isSchool && p.monthly) || null;
  const familyPlan = membershipPlans.find((p) => /family plus/i.test(p.name)) || null;
  const [products, setProducts] = useState([]);
  const [apps, setApps] = useState([]);
  const [books, setBooks] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  // A failed catalogue request must never read as "nothing is for sale".
  const [productsFailed, setProductsFailed] = useState(false);
  const [productsAttempt, setProductsAttempt] = useState(0);
  const [ratings, setRatings] = useState({});
  const [stats, setStats] = useState(null);

  // Load every published product, in the order the catalogue sets (sortOrder).
  // The list is paged by the server, so keep asking for the next page until the
  // whole catalogue is in — otherwise products past the first page never show.
  useEffect(() => {
    let cancelled = false;
    setLoadingProducts(true);
    setProductsFailed(false);
    (async () => {
      try {
        const items = await withRetry(async () => {
          const collected = [];
          let cursor = null;
          do {
            const page = await base44.entities.DigitalProduct.filter(
              { isPublished: true },
              { sort: "sortOrder", limit: 200, ...(cursor ? { cursor } : {}) }
            );
            collected.push(...(page.items || []));
            cursor = page.next_cursor || null;
          } while (cursor);
          return collected;
        });
        if (!cancelled) setProducts(items);
      } catch {
        // Retried three times with a growing wait: say so, never "nothing here".
        if (!cancelled) setProductsFailed(true);
      } finally {
        if (!cancelled) setLoadingProducts(false);
      }
    })();
    return () => { cancelled = true; };
  }, [productsAttempt]);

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
        if (!cancelled) setBooks(withoutArchivedDuplicates(items).filter((book) => !isRestrictedBook(book)));
      } catch {
        // the shelves then simply show the coloring packs
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // The family apps have a shelf of their own in the shop.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // The same list the /apps catalogue reads, fetched once per visit.
        const page = await loadOnce(CACHE_KEYS.apps, () =>
          base44.entities.App.filter({ isPublished: true }, "sortOrder", 200)
        );
        const list = Array.isArray(page) ? page : page?.items || [];
        if (!cancelled) setApps(list.filter((app) => app.isPublished !== false));
      } catch {
        // the shop then simply shows the four product shelves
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
        stories: counts.stories,
        safetySheets: counts.safetySheets,
        menus: counts.menus,
        printables: counts.printables,
      });
    })();
    return () => { cancelled = true; };
  }, []);

  // The hero leads with the complete Amazing Me collection — the one purchase
  // that holds the whole series.
  const bundle = useMemo(
    () =>
      products.find(
        (p) => p.series_slug === "amazing-me" && (p.unlock_volumes || []).length === 0
      ) || null,
    [products]
  );

  // The bundle shown in the hero block above is not repeated in the grid — one
  // product, one card. Everything else renders once, keyed by its record id.
  const gridProducts = useMemo(
    () => products.filter((p) => !bundle || p.id !== bundle.id),
    [products, bundle]
  );

  // Four shelves instead of one long grid: single books, series bundles,
  // printable packs and family apps. Nothing is hand-listed.
  const groups = useMemo(
    () => groupShop({ products: gridProducts, apps, books }),
    [gridProducts, apps, books]
  );

  if (loading) return <PageLoader />;

  const empty = !loadingProducts && groups.length === 0;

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
            Instant downloads for ages 3 to 12 and 13 and plus: eBooks, read-along editions and printable activity packs.
          </p>
        </div>
      </section>

      <section className="container-pad mx-auto max-w-pad pb-6">
        <ShopTrustBand setting={setting} />
      </section>

      <section className="container-pad mx-auto max-w-pad pb-10">
        <ShopBundleHero stats={stats} bundle={bundle} catalogue={products} />
      </section>

      <OccasionRow />

      {/* Admin-only: what a buyer would actually receive for the three Twelve
          collections, and why none of them is on sale. */}
      <section className="container-pad mx-auto max-w-pad">
        <ToConfirmNote className="mt-0 mb-8">
          TO CONFIRM: the three Twelve: Ready for Anything collections (Books 1–5, 6–10, 11–15)
          are set to “product build pending” and cannot be bought. The file attached to each is a
          ZIP holding only two printer PDFs — a paperback cover and a 6×9 interior — with no eBook
          or read-along edition a family could read. Attach a reader edition, or confirm the five
          stories should unlock in the reader instead.
        </ToConfirmNote>
      </section>

      {loadingProducts ? (
        <section className="container-pad mx-auto max-w-pad pb-16">
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
            Loading the shop…
          </div>
        </section>
      ) : productsFailed ? (
        <section className="container-pad mx-auto max-w-pad pb-16">
          <LoadError noun="shop" onRetry={() => setProductsAttempt((n) => n + 1)} />
        </section>
      ) : empty ? (
        <section className="container-pad mx-auto max-w-pad pb-16">
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
            Nothing to show here right now — please check back later.
          </div>
        </section>
      ) : (
        groups.map((group) => (
          <ShopGroupSection key={group.key} group={group} ratings={ratings} books={books} />
        ))
      )}

      <section className="container-pad mx-auto max-w-pad pb-16">
        <div className="rounded-3xl bg-card border border-border p-6 md:p-10 soft-shadow">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="max-w-2xl">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-bold uppercase tracking-wide">
                Membership
              </span>
              <h2 className="mt-3 font-display text-2xl md:text-3xl font-extrabold text-foreground">
                {(readerPlan && readerPlan.name) || "Reader"} and {familyPlan?.name || "Family Plus"}{" "}
                memberships
              </h2>
              <p className="mt-2 text-muted-foreground">
                {(readerPlan && readerPlan.name) || "Reader"} unlocks the read-along edition of every
                book. {familyPlan?.name || "Family Plus"} adds every printable pack and kit, the family
                safety printables, the Just-in-Case Family Planner and up to 4 child profiles.
              </p>
              {[readerPlan?.monthlyShort, familyPlan?.monthlyShort].some(Boolean) && (
                <p className="mt-2 font-semibold text-foreground">
                  {[readerPlan?.monthlyShort, familyPlan?.monthlyShort].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
            <Link
              to="/membership"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              See the plans <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {readerPlan && readerPlan.features.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {readerPlan.features.slice(0, 4).map((feature) => (
                <li key={feature} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-primary shrink-0" /> {feature}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* One free starter per age band, in place of the single chart offer. */}
      <section className="container-pad mx-auto max-w-pad pb-20">
        <AgeBandSignup variant="bare" source="shop" />
      </section>
    </PageShell>
  );
}