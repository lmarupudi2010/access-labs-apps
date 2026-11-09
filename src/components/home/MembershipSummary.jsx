import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import usePlans from "@/hooks/usePlans";

// The membership in one block: the plan the membership page sells, both of its
// terms side by side, and its own inclusions — all read from the Plans entity, so
// the home page can never quote a price the checkout does not charge. One button
// takes the visitor to the page that sells it.
export default function MembershipSummary() {
  const { plans, loading } = usePlans();
  const plan =
    plans.find((row) => /access labs family/i.test(row.name) && row.monthly) ||
    plans.find((row) => !row.isFree && !row.isSchool && row.monthly && row.yearly) ||
    null;

  if (loading || !plan) return null;

  const terms = [
    plan.monthly && { key: "monthly", name: "Monthly", price: plan.monthly },
    plan.yearly && { key: "yearly", name: "Yearly", price: plan.yearly },
  ].filter(Boolean);

  return (
    <section id="membership" className="scroll-mt-24 border-y border-border bg-background">
      <div className="container-pad mx-auto max-w-pad py-12 md:py-20">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent-foreground">
            {plan.name}
          </span>
          <h2 className="mt-3 font-display text-2xl font-extrabold text-foreground text-balance md:text-4xl">
            Every story, sheet and menu in one membership
          </h2>
          <p className="mt-2 text-muted-foreground">
            Free books stay free for everyone. A membership adds the whole narrated library and the
            whole printable collection, with new titles as they publish.
          </p>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          {terms.map((term) => (
            <div key={term.key} className="rounded-2xl border border-border bg-card p-5 soft-shadow">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-extrabold text-foreground">{term.name}</h3>
                {plan.badge && term.key === "yearly" && (
                  <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent-foreground">
                    {plan.badge}
                  </span>
                )}
              </div>
              <p className="mt-2">
                <span className="text-3xl font-extrabold text-foreground">{term.price.label}</span>
                <span className="text-sm text-muted-foreground">{term.price.cadence}</span>
              </p>
              {plan.trialDays > 0 && (
                <p className="mt-1 text-xs font-semibold text-primary">
                  Starts with {plan.trialDays} days free
                </p>
              )}
            </div>
          ))}
        </div>

        {plan.features.length > 0 && (
          <ul className="mt-6 grid gap-2 sm:grid-cols-2">
            {plan.features.map((feature) => (
              <li key={feature} className="flex gap-2 text-sm text-muted-foreground">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        )}

        <Link
          to="/membership"
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground soft-shadow transition-colors hover:bg-primary/90"
        >
          See membership plans
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}