import React from "react";
import { Link } from "react-router-dom";
import { Check, Minus } from "lucide-react";

// Free, Premium and Family Plus, side by side. Every price is read from the
// plan records themselves; the yearly saving is calculated from that record's
// own monthly and yearly prices and is only shown when the maths really works
// out. A tier the plan settings do not price says "Price shown at checkout"
// rather than quoting a number nothing would charge.
function savingPercent(monthly, yearly) {
  if (!monthly?.amount || !yearly?.amount) return null;
  const full = monthly.amount * 12;
  if (full <= 0) return null;
  const saved = Math.round((1 - yearly.amount / full) * 100);
  return saved >= 5 && saved <= 90 ? saved : null;
}

function PriceCell({ plan, term }) {
  const price = plan?.[term];
  if (!plan) return <span className="text-muted-foreground">Price shown at checkout</span>;
  if (!price) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="font-display text-lg font-extrabold text-foreground">
      {price.label}
      <span className="text-sm font-semibold text-muted-foreground">{price.cadence}</span>
    </span>
  );
}

export default function PlanComparisonTable({ plans = [] }) {
  const free = plans.find((p) => p.isFree) || null;
  const premium =
    plans.find((p) => /premium/i.test(p.name) && !/ultra/i.test(p.name)) ||
    plans.find((p) => !p.isFree && !p.isSchool) ||
    null;
  const family = plans.find((p) => /family\s*plus/i.test(p.name)) || null;

  const saving = savingPercent(premium?.monthly, premium?.yearly);
  const columns = [
    { key: "free", plan: free, title: "Free" },
    { key: "premium", plan: premium, title: "Premium" },
    { key: "family", plan: family, title: "Family Plus" },
  ];

  const features = (plan) => (plan?.features || []).slice(0, 6);

  return (
    <section className="mt-16">
      <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
        Compare the plans
      </h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Free reading forever, or a plan that opens the whole library. Every price below is read from
        the live plan settings.
      </p>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="w-40 py-3 pr-4 font-bold text-foreground"></th>
              {columns.map(({ key, title }) => (
                <th key={key} scope="col" className="py-3 pr-4 font-bold text-primary">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border/70 align-top">
              <th scope="row" className="py-4 pr-4 font-semibold text-foreground">Monthly</th>
              {columns.map(({ key, plan }) => (
                <td key={key} className="py-4 pr-4">
                  {plan?.isFree ? (
                    <span className="font-display text-lg font-extrabold text-foreground">Free</span>
                  ) : (
                    <PriceCell plan={plan} term="monthly" />
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-b border-border/70 align-top">
              <th scope="row" className="py-4 pr-4 font-semibold text-foreground">Yearly</th>
              {columns.map(({ key, plan }) => (
                <td key={key} className="py-4 pr-4">
                  {plan?.isFree ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <PriceCell plan={plan} term="yearly" />
                  )}
                  {key === "premium" && saving && (
                    <p className="mt-1 text-xs font-semibold text-primary">
                      Save about {saving}% a year against paying monthly
                    </p>
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-b border-border/70 align-top">
              <th scope="row" className="py-4 pr-4 font-semibold text-foreground">What you get</th>
              {columns.map(({ key, plan }) => (
                <td key={key} className="py-4 pr-4">
                  {plan && features(plan).length ? (
                    <ul className="space-y-1.5">
                      {features(plan).map((feature) => (
                        <li key={feature} className="flex gap-1.5 text-foreground/85">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-b border-border/70 align-top">
              <th scope="row" className="py-4 pr-4 font-semibold text-foreground">Child profiles</th>
              {columns.map(({ key, plan }) => (
                <td key={key} className="py-4 pr-4">
                  {key === "family" ? (
                    plan?.childProfiles ? (
                      <span className="text-foreground">{plan.childProfiles}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Minus className="h-4 w-4" aria-hidden="true" /> Not set yet
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Minus className="h-4 w-4" aria-hidden="true" /> Not set yet
                    </span>
                  )}
                </td>
              ))}
            </tr>
            <tr className="align-top">
              <th scope="row" className="py-4 pr-4 font-semibold text-foreground">Cancel</th>
              {columns.map(({ key, plan }) => (
                <td key={key} className="py-4 pr-4 text-foreground/85">
                  {plan && !plan.isFree ? "Any time, from your account page" : "—"}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-sm text-muted-foreground">
        Need a classroom or school licence?{" "}
        <Link to="/teachers" className="font-semibold text-primary hover:underline">
          Ask about classroom pricing
        </Link>
        .
      </p>
    </section>
  );
}