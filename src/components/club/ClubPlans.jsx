import React from "react";
import PricingTierCard from "@/components/shop/PricingTierCard";

const MONTHLY_ITEMS = [
  "Every story, read aloud",
  "Read for Me editions, ad-free",
  "A new printable every month",
  "New stories as they arrive",
];

const YEARLY_ITEMS = [
  "Everything in Monthly",
  "Two months free",
  "One payment for the year",
  "Cancel any time",
];

function PlanAction({ plan }) {
  if (!plan.url) {
    return (
      <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-muted text-muted-foreground font-semibold cursor-not-allowed">
        Coming soon
      </span>
    );
  }
  if (plan.gumroad) {
    return (
      <a
        href={plan.url}
        className="gumroad-button inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        data-gumroad-overlay-checkout="true"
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
      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
    >
      Join the Club – {plan.short}
    </a>
  );
}

// The two Read-Along Club plans: monthly and yearly.
export default function ClubPlans({ plans }) {
  return (
    <section className="grid gap-6 md:grid-cols-2 max-w-3xl">
      <PricingTierCard
        eyebrow="Monthly"
        priceLabel={plans.monthly.amount}
        cadence={plans.monthly.cadence}
        items={MONTHLY_ITEMS}
        action={<PlanAction plan={plans.monthly} />}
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