import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { planCheckoutHref } from "@/lib/checkoutLinks";

const LINK = "inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors";

// The terms one plan offers in the visitor's own currency. Every term subscribes through the
// app's own checkout, built from the plan record's id and term — there are no provider links to
// keep in step, so a term that has a price is always joinable, and the amount charged is
// resolved server-side from this same plan record.
export default function PlanTerms({ plan }) {
  if (!plan.terms.length) return null;

  return (
    <div className="space-y-3">
      {plan.terms.map((term) => (
        <div key={term.key} className="rounded-2xl border border-border p-4 text-left">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-foreground">{term.label}</div>
              <div className="text-sm text-muted-foreground">
                {term.price}
                {term.unit}
              </div>
            </div>

            <Link to={planCheckoutHref(plan.id, term.key, term.currency)} data-testid="buy-button" className={LINK}>
              Join <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}