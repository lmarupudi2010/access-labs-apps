import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import PricingTierCard from "@/components/shop/PricingTierCard";

const LINK =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

// The terms a plan record can price, in the order the card lists them.
const TERMS = [
  { key: "monthly", field: "monthly" },
  { key: "six_month", field: "sixMonth" },
  { key: "yearly", field: "yearly" },
];

// One membership tier. The headline is the first term the record actually
// prices (monthly, then yearly, then six-monthly) and every other recorded term
// is named beside it as its own join link, so a card shows every price the
// record holds and each one can be bought. Free opens the Library, Classroom
// opens the schools page.
export default function PlanCard({ plan }) {
  const priced = TERMS.map((term) => ({ ...term, price: plan[term.field] })).filter(
    (term) => term.price
  );
  const headline = priced[0] || null;
  const others = priced.slice(1);
  const href = (term) => plan.hrefs[term.key] || plan.hrefs.monthly;

  let action;
  if (plan.isSchool) {
    action = (
      <Link to="/ForSchools" className={LINK}>
        For schools <ArrowRight className="w-4 h-4" />
      </Link>
    );
  } else if (plan.isFree || !headline) {
    action = (
      <Link to="/Library" className={LINK}>
        Start free <ArrowRight className="w-4 h-4" />
      </Link>
    );
  } else {
    action = (
      <div className="flex flex-col items-start gap-2">
        <Link to={href(headline)} data-testid="buy-button" className={LINK}>
          Join — {headline.price.label}
          {headline.price.cadence} <ArrowRight className="w-4 h-4" />
        </Link>
        {others.length > 0 && (
          <p className="text-xs font-semibold text-muted-foreground">
            or join{" "}
            {others.map((term, index) => (
              <span key={term.key}>
                {index > 0 ? " · " : ""}
                <Link to={href(term)} className="text-primary hover:underline">
                  {term.price.label} {term.price.cadence}
                </Link>
              </span>
            ))}
          </p>
        )}
      </div>
    );
  }

  return (
    <PricingTierCard
      eyebrow={plan.name}
      priceLabel={headline ? headline.price.label : "Free"}
      cadence={headline ? headline.price.cadence : ""}
      items={plan.features}
      action={action}
      highlight={!!plan.badge}
      ribbon={plan.badge || undefined}
    />
  );
}