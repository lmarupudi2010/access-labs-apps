import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import PricingTierCard from "@/components/shop/PricingTierCard";

const LINK =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors";

// One membership tier. Free opens the Library, Classroom goes to the schools
// page, and every paid tier joins through its own plan checkout link for the
// term the visitor picked.
export default function PlanCard({ plan, term = "monthly" }) {
  const picked = plan[term] || plan.monthly || null;

  let action;
  // The classroom tier is quoted rather than bought, so it is checked before
  // the free tier (both record no monthly price).
  if (plan.isSchool) {
    action = (
      <Link to="/ForSchools" className={LINK}>
        For schools <ArrowRight className="w-4 h-4" />
      </Link>
    );
  } else if (plan.isFree) {
    action = (
      <Link to="/Library" className={LINK}>
        Start free <ArrowRight className="w-4 h-4" />
      </Link>
    );
  } else {
    action = (
      <Link to={plan.hrefs[term] || plan.hrefs.monthly} data-testid="buy-button" className={LINK}>
        Join <ArrowRight className="w-4 h-4" />
      </Link>
    );
  }

  const priceLabel = picked ? picked.label : plan.isSchool ? "By quote" : "Free";

  return (
    <PricingTierCard
      eyebrow={plan.name}
      priceLabel={priceLabel}
      cadence={picked ? picked.cadence : ""}
      items={plan.features}
      action={action}
      highlight={!!plan.badge}
      ribbon={plan.badge || undefined}
    />
  );
}