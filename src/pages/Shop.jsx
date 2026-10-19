import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ShopCard from "@/components/shop/ShopCard";
import FreeChartSignup from "@/components/shop/FreeChartSignup";
import ShopTrustBand from "@/components/shop/ShopTrustBand";
import { hasText } from "@/lib/homeUtils";

// Public Shop page for paid digital downloads. Only lists DigitalProduct
// records that are published, paid (isFree=false), and have a buy_url. The
// Buy now buttons are Gumroad overlay links. The free-chart email section
// stays hidden until a free-chart URL is configured in SiteSetting.
export default function Shop() {
  const { setting, loading } = useSiteSetting();
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  // Load the Gumroad overlay script once.
  useEffect(() => {
    if (document.querySelector("script[data-gumroad]")) return;
    const s = document.createElement("script");
    s.src = "https://gumroad.com/js/gumroad.js";
    s.async = true;
    s.setAttribute("data-gumroad", "");
    document.body.appendChild(s);
  }, []);

  // Load published, paid products. buy_url is filtered client-side (non-empty).
  useEffect(() => {
    let cancelled = false;
    base44.entities.DigitalProduct
      .filter({ isPublished: true, isFree: false }, { sort: "sortOrder", limit: 50 })
      .then((page) => {
        if (cancelled) return;
        const items = (page.items || []).filter((p) => hasText(String(p.buy_url || "")));
        setProducts(items);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadingProducts(false); });
    return () => { cancelled = true; };
  }, []);

  const featured = useMemo(
    () => products.find((p) => p.is_featured) || null,
    [products]
  );
  const rest = useMemo(
    () => products.filter((p) => !p.is_featured),
    [products]
  );

  if (loading) return <PageLoader />;

  const empty = !loadingProducts && products.length === 0;
  const freeChartUrl = String(setting?.freeChartUrl || "").trim();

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

      <section className="container-pad mx-auto max-w-pad pb-16">
        {loadingProducts ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
            Loading the shop…
          </div>
        ) : empty ? (
          <div className="rounded-3xl border border-border bg-card soft-shadow p-10 md:p-14 text-center">
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
              Shop opening soon
            </h2>
            <p className="mt-3 text-muted-foreground max-w-md mx-auto">
              We&rsquo;re putting the finishing touches on our paid downloads. In the meantime, explore our
              growing collection of free printables.
            </p>
            <Link
              to="/Catalog/Printables"
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Browse free printables
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {featured && (
              <ShopCard product={featured} featured />
            )}
            {rest.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {rest.map((p) => (
                  <ShopCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {hasText(freeChartUrl) && <FreeChartSignup chartUrl={freeChartUrl} />}
    </PageShell>
  );
}