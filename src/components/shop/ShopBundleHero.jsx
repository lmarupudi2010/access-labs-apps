import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, ShieldCheck, Apple, Layers, ArrowRight } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import { COUNT_LABELS, showCount } from "@/lib/catalogCounts";
import { formatProductPrice } from "@/lib/digitalProducts";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import MembershipIncludedNote from "@/components/shop/MembershipIncludedNote";
import { bundleSavings } from "@/lib/shopPricing";
import { isOwnSiteHref, productCheckoutHref } from "@/lib/checkoutLinks";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// Four-pillar hero for the Shop page: merchandise the unique advantage that
// stories, safety, nutrition, and printables all live in one place — no
// competitor spans them. Leads with live content counts and a bundle CTA when
// a Bundle DigitalProduct with a buy_url exists, otherwise links to each pillar.
export default function ShopBundleHero({ stats, bundle, catalogue }) {
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();
  // Counts come from the one shared module; while one is still loading the
  // pillar shows no figure rather than a zero.
  // The same figures and the same labels the home page band shows, read from the
  // one shared count module so the two pages can never disagree.
  const pillars = [
    { Icon: BookOpen, label: COUNT_LABELS.stories, value: showCount(stats?.stories), to: "/books?format=fiction" },
    { Icon: ShieldCheck, label: COUNT_LABELS.safety, value: showCount(stats?.safetySheets), to: "/safety-printables" },
    { Icon: Apple, label: COUNT_LABELS.menus, value: showCount(stats?.menus), to: "/nutrition" },
    { Icon: Layers, label: COUNT_LABELS.printables, value: showCount(stats?.printables), to: "/free-printables" },
  ];
  const buy = String(bundle?.buy_url || "").trim();
  // A buy_url that points back at this site's own checkout is handled in this tab,
  // built from the bundle's id, instead of opening a second tab.
  const ownBuy = isOwnSiteHref(buy);
  const priceLabel = formatProductPrice(bundle, currency);
  // The volumes' own live prices make the "was", so the saving quoted here
  // always matches the volume prices listed further down this same page.
  const savings = bundleSavings(bundle, catalogue);

  return (
    <section className="rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/10 border border-border p-6 md:p-10 soft-shadow">
      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-primary text-primary-foreground">
        <Layers className="w-3.5 h-3.5" /> Four pillars, one home
      </span>
      <h2 className="mt-4 font-display text-2xl md:text-4xl font-extrabold text-foreground max-w-3xl text-balance">
        Reading, safety, nutrition, and printables — together in one calm, curated place.
      </h2>
      <p className="mt-3 text-muted-foreground max-w-2xl">
        No other service spans all four. Our books exist nowhere else, our safety sheets are country-aware,
        and our menus are written for each age band — all designed to enrich the same home.
      </p>

      <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
        {pillars.map((p) => (
          <Link key={p.label} to={p.to} className="rounded-2xl bg-card border border-border p-4 hover:border-primary transition-colors">
            <p.Icon className="w-5 h-5 text-primary" />
            <div className="mt-2 font-display text-2xl font-extrabold text-foreground">{p.value || "—"}</div>
            <div className="text-xs font-semibold text-muted-foreground">{p.label}</div>
          </Link>
        ))}
      </div>

      {bundle ? (
        <div className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl bg-card border border-border p-5">
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wide text-primary">The bundle</div>
            <h3 className="font-display text-lg font-extrabold text-foreground">{bundle.title}</h3>
            {hasText(bundle.description) && (
              <p className="text-sm text-muted-foreground line-clamp-2">{bundle.description}</p>
            )}
          </div>
          <div className="ml-auto flex items-center gap-3">
            {storeBuild ? (
              <StoreBuildPriceNote />
            ) : (
              <>
                {/* The ten volumes' own prices, summed, shown beside the price
                    so the comparison can be checked on this page. */}
                {savings && (
                  <span className="text-sm font-semibold text-muted-foreground line-through">
                    ${savings.total.toFixed(2)}
                  </span>
                )}
                {hasText(priceLabel) && (
                  <span className="font-display text-xl font-extrabold text-foreground">{priceLabel}</span>
                )}
                <div className="flex flex-col items-start gap-1.5">
                  {savings && (
                    <span className="text-xs font-bold text-muted-foreground">
                      Save ${savings.saveUsd.toFixed(2)} ({savings.savePct}%) on the ten volumes
                    </span>
                  )}
                  {/* One membership line only: the shared note below is the one
                      that says the bundle is included in the membership. */}
                  <MembershipIncludedNote label="Included in Family Plus" />
                </div>
                {hasText(buy) &&
                  (ownBuy ? (
                    <Link
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                      to={productCheckoutHref(bundle.id)}
                      data-testid="buy-button"
                    >
                      Get the bundle <ArrowRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <a
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                      href={buy}
                      target="_blank"
                      rel="noopener"
                      data-testid="buy-button"
                    >
                      Get the bundle <ArrowRight className="w-4 h-4" />
                    </a>
                  ))}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/books" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors">
            Explore books <ArrowRight className="w-4 h-4" />
          </Link>
          <Link to="/safety-printables" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-card border border-border text-sm font-semibold hover:border-primary transition-colors">
            Safety printables
          </Link>
          <Link to="/nutrition" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-card border border-border text-sm font-semibold hover:border-primary transition-colors">
            Nutrition corner
          </Link>
        </div>
      )}
    </section>
  );
}