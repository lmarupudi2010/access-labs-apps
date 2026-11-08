import React, { useState } from "react";
import PlanCard from "@/components/club/PlanCard";

const TERMS = [
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
];

// Tiers that are no longer sold. Their records stay in the Plans entity so past
// members are unaffected, but they are never offered here again.
const LEGACY_TIERS = ["reader", "family plus", "all access"];

const isLegacy = (plan) => LEGACY_TIERS.includes(String(plan.name || "").trim().toLowerCase());

// The tiers the Plans entity holds, in sort_order, behind one monthly / yearly
// switch. Nothing here is typed in by hand: the cards read the plan records.
export default function ClubPlans({ plans = [] }) {
  const [term, setTerm] = useState("monthly");
  const current = plans.filter((plan) => !isLegacy(plan));
  if (!current.length) return null;

  return (
    <section className="max-w-6xl">
      <div
        className="inline-flex rounded-full border border-border bg-card p-1"
        role="group"
        aria-label="Billing term"
      >
        {TERMS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTerm(t.key)}
            aria-pressed={term === t.key}
            className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
              term === t.key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {current.map((plan) => (
          <PlanCard key={plan.id} plan={plan} term={term} />
        ))}
      </div>
    </section>
  );
}