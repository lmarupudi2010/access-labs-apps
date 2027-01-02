import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import usePlans from "@/hooks/usePlans";
import PlainTerm from "@/components/shared/PlainTerm";

// Every paid plan in one block, in sort_order, each priced from its own Plans
// record with its monthly book allowance. Nothing is typed in, so the home page
// can never quote a price the checkout does not charge, and a tier that is not
// active yet never appears.
export default function MembershipSummary() {
  const { plans, loading } = usePlans();
  const cards = plans.filter((p) => !p.isSchool && (p.isFree || p.monthly || p.yearly));

  if (loading || !cards.length) return null;

  const familyName = cards.find((p) => /family plus/i.test(p.name))?.name || "Family Plus";

  return (
    <section id="membership" className="scroll-mt-24 border-y border-border bg-background">
      <div className="container-pad mx-auto max-w-pad py-12 md:py-20">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent-foreground">
            Membership
          </span>
          <h2 className="mt-3 font-display text-2xl font-extrabold text-foreground text-balance md:text-4xl">
            Pick how many books a month
          </h2>
          <p className="mt-2 text-muted-foreground">
            Free books stay free for everyone. Free includes 1 child profile. Reader includes 2.
            Every paid plan opens the narrated library, up to its monthly book allowance. {familyName} adds
            every printable pack and kit, the family safety printables and 4 child profiles.
          </p>
          <PlainTerm term="family-plus" className="mt-2" />
        </div>

        <div className={`mt-7 grid gap-4 sm:grid-cols-2 ${cards.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          {cards.map((plan) => {
            const headline = plan.monthly || plan.yearly;
            return (
              <div key={plan.id} className="rounded-2xl border border-border bg-card p-5 soft-shadow">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-extrabold text-foreground">{plan.name}</h3>
                  {plan.badge && (
                    <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent-foreground">
                      {plan.badge}
                    </span>
                  )}
                </div>
                {headline && (
                  <p className="mt-2">
                    <span className="text-3xl font-extrabold text-foreground">{headline.label}</span>
                    <span className="text-sm text-muted-foreground">{headline.cadence}</span>
                  </p>
                )}
                {plan.monthly && plan.yearly && (
                  <p className="mt-1 text-xs font-semibold text-primary">
                    Or {plan.yearly.label} a year
                  </p>
                )}
                {plan.booksLabel && (
                  <p className="mt-3 text-sm font-bold text-foreground" data-testid="books-label">
                    {plan.booksLabel}
                  </p>
                )}
                {plan.features.length > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {plan.features.slice(0, 3).map((feature) => (
                      <li key={feature} className="flex gap-2 text-sm text-muted-foreground">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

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
