import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import PricingTierCard from "@/components/shop/PricingTierCard";

const LINK =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

// One membership tier, priced in the term the page's toggle is set to. Classroom
// is sold as a yearly licence, so it always shows the yearly price from its own
// record; the free tier shows no price at all. The yearly term carries its
// effective monthly equivalent, taken from the yearly price itself.
export default function PlanCard({ plan, term = "monthly" }) {
  const chosen = plan.isSchool
    ? plan.yearly || plan.monthly
    : plan[term] || plan.monthly || plan.yearly;

  let action;
  if (plan.isSchool) {
    action = (
      <Link to="/teachers" className={LINK}>
        For schools <ArrowRight className="w-4 h-4" />
      </Link>
    );
  } else if (plan.isFree || !chosen) {
    action = (
      <Link to="/register" className={LINK}>
        Start free <ArrowRight className="w-4 h-4" />
      </Link>
    );
  } else {
    action = (
      <Link
        to={plan.hrefs[term] || plan.hrefs.monthly}
        data-testid="buy-button"
        className={LINK}
      >
        Join — {chosen.label}
        {chosen.cadence} <ArrowRight className="w-4 h-4" />
      </Link>
    );
  }

  // What the yearly price works out to each month. A school licence is priced
  // yearly on purpose, so it carries no monthly equivalent.
  const note =
    term === "yearly" && !plan.isSchool && plan.yearlyPerMonth
      ? `Works out to ${plan.yearlyPerMonth}`
      : undefined;

  return (
    <PricingTierCard
      eyebrow={plan.name}
      priceLabel={chosen ? chosen.label : "Free"}
      cadence={chosen ? chosen.cadence : ""}
      note={note}
      items={plan.booksLabel ? [plan.booksLabel, ...plan.features] : plan.features}
      action={action}
      highlight={!!plan.badge}
      ribbon={plan.badge || undefined}
    />
  );
}