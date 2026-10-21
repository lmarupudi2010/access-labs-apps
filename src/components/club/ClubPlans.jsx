import React from "react";
import PricingTierCard from "@/components/shop/PricingTierCard";
import PlanTerms from "@/components/club/PlanTerms";

// One card per plan, straight from the Plans entity in sort_order. The headline is the
// plan's monthly term, every term it offers in the visitor's currency is listed with
// its own join button, and a plan's badge becomes its card ribbon.
export default function ClubPlans({ plans = [] }) {
  if (!plans.length) return null;

  return (
    <section className="grid gap-6 md:grid-cols-2 max-w-4xl">
      {plans.map((plan) => (
        <PricingTierCard
          key={plan.id}
          eyebrow={plan.name}
          priceLabel={plan.monthly ? plan.monthly.price : ""}
          cadence={plan.monthly ? plan.monthly.cadence : ""}
          items={plan.features}
          action={<PlanTerms plan={plan} />}
          highlight={!!plan.badge}
          ribbon={plan.badge || undefined}
        />
      ))}
    </section>
  );
}