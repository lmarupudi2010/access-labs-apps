import React from "react";
import PlanCard from "@/components/club/PlanCard";

// Every active tier the Plans entity holds, in sort_order. Nothing is filtered
// out and nothing is typed in by hand: a plan that should not be sold any more
// is unpublished in the entity, and each card carries that plan's own monthly,
// six-month and yearly prices.
export default function ClubPlans({ plans = [] }) {
  if (!plans.length) return null;

  return (
    <section className="max-w-6xl" aria-label="Membership plans">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} />
        ))}
      </div>
    </section>
  );
}