import React from "react";
import { hasText } from "@/lib/homeUtils";
import PricingTierCard from "@/components/shop/PricingTierCard";

// Clear free-vs-paid breakdown for the Shop page: the always-free tier, the
// monthly All Access Books plan, and the annual plan that includes every book
// and every printable. Both prices come from SiteSetting, so they can be
// changed in Site Settings without touching this file.
export default function ShopPricingSection({ setting }) {
  const planName = hasText(setting?.subscriptionPlanName) ? setting.subscriptionPlanName : "All Access Books";
  const monthlyPrice = Number.isFinite(setting?.subscriptionPrice) ? setting.subscriptionPrice : 24.99;
  const annualPrice = Number.isFinite(setting?.subscriptionAnnualPrice) ? setting.subscriptionAnnualPrice : 200;

  const freeItems = [
    "Safety & wellbeing printables",
    "Dietitian advice guides",
    "Age-banded weekly menus",
    "Activity sheets & coloring pages",
  ];
  const monthlyItems = [
    "Every original book, ad-free",
    "Read-along with word-level karaoke",
    "Word glossary & discussion questions",
    "Parent companion AI agent",
  ];
  const annualItems = [
    "All books: every original title, ad-free",
    "All printables: every sheet in the shop, included",
    "Read-along with word-level karaoke",
    "Word glossary & discussion questions",
    "Parent companion AI agent",
  ];

  return (
    <section className="grid gap-6 md:grid-cols-3">
      <PricingTierCard
        eyebrow="Always free"
        priceLabel="$0"
        items={freeItems}
        cta="Browse free printables"
        ctaTo="/Catalog/Printables"
        variant="link"
      />

      <PricingTierCard
        eyebrow={planName}
        priceLabel={`$${monthlyPrice.toFixed(2)}`}
        cadence="/month"
        items={monthlyItems}
        cta={`Start ${planName}`}
        ctaTo="/Catalog/Books"
      />

      <PricingTierCard
        eyebrow={`${planName} Annual`}
        priceLabel={`$${annualPrice.toFixed(2)}`}
        cadence="/year"
        items={annualItems}
        cta="Start the annual plan"
        ctaTo="/Catalog/Books"
        highlight
        ribbon="Best value"
      />
    </section>
  );
}