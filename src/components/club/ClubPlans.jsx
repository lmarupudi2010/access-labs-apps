import React from "react";
import PricingTierCard from "@/components/shop/PricingTierCard";

const MONTHLY_ITEMS = [
  "Every story, read aloud",
  "Read for Me editions, ad-free",
  "A new printable every month",
  "New stories as they arrive",
];

const SEMI_ANNUAL_ITEMS = [
  "Everything in Monthly",
  "One payment every six months",
  "A little less than paying monthly",
  "Cancel any time",
];

const YEARLY_ITEMS = [
  "Everything in Monthly",
  "Two months free",
  "One payment for the year",
  "Cancel any time",
];

// Each plan's button fills the card on a phone and sits inline from the sm breakpoint up.
const ACTION = "w-full sm:w-auto justify-center min-h-[44px]";

function PlanAction({ plan }) {
  if (!plan.url) {
    return (
      <span
        className={`${ACTION} inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-muted text-muted-foreground font-semibold cursor-not-allowed`}
      >
        Coming soon
      </span>
    );
  }
  if (plan.gumroad) {
    return (
      <a
        href={plan.url}
        target="_blank"
        rel="noopener"
        data-gumroad-overlay-checkout="true"
        data-testid="buy-button"
        className={`${ACTION} gumroad-button inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors`}
      >
        Join the Club – {plan.short}
      </a>
    );
  }
  return (
    <a
      href={plan.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`${ACTION} inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors`}
    >
      Join the Club – {plan.short}
    </a>
  );
}

// The three Read-Along Club tiers: monthly, semi-annual and yearly.
export default function ClubPlans({ plans }) {
  return (
    <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 max-w-5xl">
      <PricingTierCard
        eyebrow="Monthly"
        priceLabel={plans.monthly.amount}
        cadence={plans.monthly.cadence}
        items={MONTHLY_ITEMS}
        action={<PlanAction plan={plans.monthly} />}
      />
      <PricingTierCard
        eyebrow="Semi-annual"
        priceLabel={plans.semi.amount}
        cadence={plans.semi.cadence}
        note={plans.semi.note}
        items={SEMI_ANNUAL_ITEMS}
        action={<PlanAction plan={plans.semi} />}
      />
      <PricingTierCard
        eyebrow="Yearly"
        priceLabel={plans.yearly.amount}
        cadence={plans.yearly.cadence}
        note={plans.yearly.note}
        items={YEARLY_ITEMS}
        action={<PlanAction plan={plans.yearly} />}
        highlight
        ribbon="Most popular"
      />
    </section>
  );
}