import React, { useEffect, useMemo, useState } from "react";
import { Bell } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { hasText } from "@/lib/homeUtils";
import PricingTierCard from "@/components/shop/PricingTierCard";
import FoundingPricingBanner from "@/components/shop/FoundingPricingBanner";
import AllAccessButton from "@/components/shared/AllAccessButton";

// The Shop page's pricing section: the always-free card first, then the two subscription
// tiers read from the SubscriptionPlan records (tier all_access and family_club). Tier 1's
// name and prices come from SiteSetting, that plan's source of truth; tier 2 reads its own
// plan record. Nothing in this file writes a price by hand.
//
// All Access Books subscribes through Base44 Payments, and the amount charged is resolved
// server-side from the same records this card displays. Family Club isn't open for signup yet,
// so its card offers a real "notify me" email instead of a button that would go nowhere.
export default function ShopPricingSection({ setting, counts }) {
  const [plans, setPlans] = useState([]);

  useEffect(() => {
    let cancelled = false;
    base44.entities.SubscriptionPlan
      .filter({ is_active: true }, { limit: 20 })
      .then((page) => { if (!cancelled) setPlans(page.items || []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const tiers = useMemo(() => {
    const byTier = {};
    plans.forEach((plan) => { if (plan.tier) byTier[plan.tier] = plan; });
    return byTier;
  }, [plans]);

  const allAccess = tiers.all_access;
  const family = tiers.family_club;
  const usd = (value) => (Number.isFinite(value) ? `$${Number(value).toFixed(2)}` : null);

  // Tier 1 — All Access Books, name and prices from SiteSetting.
  const tier1Name = hasText(setting?.subscriptionPlanName)
    ? setting.subscriptionPlanName
    : allAccess?.plan_name || "All Access Books";
  const tier1Monthly = usd(Number.isFinite(setting?.subscriptionPrice) ? setting.subscriptionPrice : allAccess?.price_inr);
  const tier1Annual = usd(Number.isFinite(setting?.subscriptionAnnualPrice) ? setting.subscriptionAnnualPrice : allAccess?.annual_price);

  // Tier 2 — Family Club, from its own plan record.
  const tier2Name = family?.plan_name || "Family Club";
  const tier2Monthly = usd(family?.price_inr);
  const tier2Annual = usd(family?.annual_price);

  // Released free printables, for the always-free card's honest count.
  const printables = counts ? (counts.printables || 0) + (counts.safety || 0) : 0;
  const freeNote = printables > 0
    ? `${printables} printable${printables === 1 ? "" : "s"} free right now`
    : null;

  const freeItems = [
    "Safety & wellbeing printables",
    "Dietitian advice guides",
    "Age-banded weekly menus",
    "Activity sheets & coloring pages",
  ];
  const tier1Items = [
    "Every original book, ad-free",
    "Read-along with word-level karaoke",
    "Word glossary & discussion questions",
    "Parent companion AI agent",
  ];
  const tier2Items = [
    `Everything in ${tier1Name}`,
    "Every printable kit & activity pack",
    "All safety printables",
    "Every new release as it comes out",
  ];

  // Family Club isn't open for signup yet, so its card points at a real inbox rather than a
  // buy button that cannot complete. The address is the site's own contact email.
  const notifyEmail = hasText(setting?.contactEmail) ? setting.contactEmail : "contact@accesslabsapps.com";
  const notifyHref = `mailto:${notifyEmail}?subject=${encodeURIComponent(`Notify me when ${tier2Name} opens`)}`;

  return (
    <div className="space-y-6">
      <FoundingPricingBanner setting={setting} />

      <section className="grid gap-6 md:grid-cols-3">
        <PricingTierCard
          eyebrow="Always free"
          priceLabel="$0"
          note={freeNote}
          items={freeItems}
          cta="Browse free printables"
          ctaTo="/Catalog/Printables"
          variant="link"
        />

        {tier1Monthly && (
          <PricingTierCard
            eyebrow={tier1Name}
            priceLabel={tier1Monthly}
            cadence="/month"
            note={tier1Annual ? `Annual option: ${tier1Annual}/year` : null}
            items={tier1Items}
            action={
              <AllAccessButton
                plan="monthly"
                label={`Start ${tier1Name}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
              />
            }
          />
        )}

        {tier2Monthly && (
          <PricingTierCard
            eyebrow={tier2Name}
            priceLabel={tier2Monthly}
            cadence="/month"
            note={tier2Annual ? `Annual option: ${tier2Annual}/year` : null}
            items={tier2Items}
            action={
              <a
                href={notifyHref}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                <Bell className="w-4 h-4" /> Notify me when it opens
              </a>
            }
            highlight
            ribbon="Best value"
          />
        )}
      </section>
    </div>
  );
}