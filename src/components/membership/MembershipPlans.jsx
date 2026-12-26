import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import PricingTierCard from "@/components/shop/PricingTierCard";
import { yearlySavingPercent } from "@/components/membership/PlanChooser";
import { useAuth } from "@/lib/AuthContext";

const BTN =
  "flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90";
const BTN_ALT =
  "flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card px-5 py-2.5 font-semibold text-foreground transition-colors hover:border-primary/40";

// Every plan the Plans entity holds, side by side: the free tier, the paid
// tiers and the classroom licence. Each card quotes only the terms its own
// record prices, and the yearly saving is worked out from that record's monthly
// price — nothing here is typed in as a marketing number.
export default function MembershipPlans({ plans = [] }) {
  const { isAuthenticated } = useAuth();
  if (!plans.length) return null;

  return (
    <section aria-label="Membership plans" className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {plans.map((plan) => {
        const monthly = plan.monthly;
        const yearly = plan.yearly;
        const headline = monthly || yearly;
        const saving =
          monthly && yearly ? yearlySavingPercent(monthly.amount, yearly.amount) : null;
        // Family Plus quotes its yearly term as a monthly equivalent, taken from
        // the record's own yearly price (never the monthly one multiplied up).
        const isFamilyPlus = /family\s*plus/i.test(plan.name);
        const note =
          isFamilyPlus && yearly && plan.yearlyPerMonth
            ? `${yearly.label} a year, about ${plan.yearlyPerMonth.replace("/month", " a month")}`
            : !plan.isFree && !plan.isSchool && monthly && yearly && saving
              ? `Or ${yearly.label} a year — save ${saving}% against ${monthly.label} a month`
              : undefined;

        let action;
        if (plan.isFree) {
          action = (
            <Link to={isAuthenticated ? "/library" : "/register"} className={BTN}>
              Start free <ArrowRight className="h-4 w-4" />
            </Link>
          );
        } else if (plan.isSchool) {
          action = (
            <Link to="/teachers" className={BTN_ALT}>
              For schools <ArrowRight className="h-4 w-4" />
            </Link>
          );
        } else {
          action = (
            <div className="space-y-2">
              {monthly && (
                <Link to={plan.hrefs.monthly} data-testid="buy-button" className={BTN}>
                  Join — {monthly.label}
                  {monthly.cadence} <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              {yearly && (
                <Link to={plan.hrefs.yearly} className={monthly ? BTN_ALT : BTN}>
                  Or {yearly.label} a year
                </Link>
              )}
            </div>
          );
        }

        return (
          <PricingTierCard
            key={plan.id}
            eyebrow={plan.name}
            priceLabel={plan.isFree ? "Free" : headline ? headline.label : "—"}
            cadence={plan.isFree ? "" : (headline && headline.cadence) || ""}
            note={note}
            items={plan.booksLabel ? [plan.booksLabel, ...plan.features] : plan.features}
            highlight={!!plan.badge}
            ribbon={plan.badge || undefined}
            action={action}
          />
        );
      })}
    </section>
  );
}