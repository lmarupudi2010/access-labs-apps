import React, { useState } from "react";
import PlanCard from "@/components/club/PlanCard";

// The two terms a card can be priced in. One control switches every card at
// once, so no two tiers can ever quote different terms side by side.
const TERMS = [
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
];

// Every active tier the Plans entity holds, in sort_order. A plan that is no
// longer sold is retired in the entity (is_active false) and never reaches this
// list, and each card carries that plan's own prices for the chosen term.
export default function ClubPlans({ plans = [] }) {
  const [term, setTerm] = useState("monthly");
  if (!plans.length) return null;

  return (
    <section className="max-w-6xl" aria-label="Membership plans">
      <div
        role="group"
        aria-label="Billing term"
        className="inline-flex rounded-full border border-border bg-card p-1 soft-shadow"
      >
        {TERMS.map((option) => {
          const selected = term === option.key;
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={selected}
              onClick={() => setTerm(option.key)}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                selected
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} term={term} />
        ))}
      </div>
    </section>
  );
}