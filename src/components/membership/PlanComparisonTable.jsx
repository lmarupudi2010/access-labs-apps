import React from "react";
import { Link } from "react-router-dom";
import { Check, Minus } from "lucide-react";

// Free and every active paid plan, side by side. Every figure is read from the
// plan records themselves: the prices, what each tier says it includes, how
// many child profiles it allows and whether it opens the printables. A tier the
// settings do not price says "Price shown at checkout" rather than quoting a
// number nothing would charge.
const PRINTABLES = {
  all: "Every printable, including the paid packs and the safety sheets",
  previews: "Every free printable, plus previews of the paid packs",
};

// The yearly saving against paying monthly, only when the record's own two
// prices really work out that way.
function savingPercent(monthly, yearly) {
  if (!monthly?.amount || !yearly?.amount) return null;
  const full = monthly.amount * 12;
  if (full <= 0) return null;
  const saved = Math.round((1 - yearly.amount / full) * 100);
  return saved >= 5 && saved <= 90 ? saved : null;
}

function Price({ plan, term }) {
  const price = plan?.[term];
  if (!plan) return <span className="text-muted-foreground">Price shown at checkout</span>;
  if (!price) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="font-display font-extrabold text-foreground">
      {price.label}
      <span className="text-xs font-semibold text-muted-foreground">{price.cadence}</span>
    </span>
  );
}

function Cell({ children, highlight = false, className = "" }) {
  return (
    <td
      className={`border-b border-border/70 px-2 py-3 align-top ${highlight ? "bg-primary/[0.05]" : ""} ${className}`}
    >
      {children}
    </td>
  );
}

function RowLabel({ children }) {
  return (
    <th
      scope="row"
      className="border-b border-border/70 py-3 pr-2 text-left align-top text-xs font-bold text-foreground sm:text-sm"
    >
      {children}
    </th>
  );
}

export default function PlanComparisonTable({ plans = [], className = "" }) {
  const free = plans.find((p) => p.isFree) || null;
  const paid = plans.filter((p) => !p.isFree && !p.isSchool);
  const reader = paid[0] || null;
  const family = paid.find((p) => /family\s*plus/i.test(p.name)) || null;

  // Each column is titled by its own plan record, so a renamed tier never keeps
  // an old name here. One column per active paid tier, in sort_order.
  const columns = [
    { key: "free", plan: free, title: free?.name || "Free" },
    ...(paid.length
      ? paid.map((plan) => ({
          key: plan === family ? "family" : plan.id,
          plan,
          title: plan.name,
        }))
      : [
          { key: "reader", plan: null, title: "Reader" },
          { key: "family", plan: null, title: "Family Plus" },
        ]),
  ];

  const features = (plan) => (plan?.features || []).slice(0, 6);

  return (
    <section className={`mt-16 ${className}`}>
      <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
        Compare the plans
      </h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Free reading forever, {reader?.name || "Reader"} for the narrated library,{" "}
        {family?.name || "Family Plus"} for the printables and more child profiles. Every figure
        below is read from the live plan settings.
      </p>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-[26%] pb-2" />
              {columns.map(({ key, title }) => (
                <th
                  key={key}
                  scope="col"
                  className={`px-2 pb-2 align-bottom font-display text-base font-extrabold ${
                    key === "family" ? "text-primary" : "text-foreground"
                  }`}
                >
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <RowLabel>Monthly</RowLabel>
              {columns.map(({ key, plan }) => (
                <Cell key={key} highlight={key === "family"}>
                  {plan?.isFree ? (
                    <span className="font-display font-extrabold text-foreground">Free</span>
                  ) : (
                    <Price plan={plan} term="monthly" />
                  )}
                </Cell>
              ))}
            </tr>
            <tr>
              <RowLabel>Yearly</RowLabel>
              {columns.map(({ key, plan }) => (
                <Cell key={key} highlight={key === "family"}>
                  {plan?.isFree ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <Price plan={plan} term="yearly" />
                  )}
                  {key !== "family" && !plan?.isFree && savingPercent(plan?.monthly, plan?.yearly) && (
                    <p className="mt-1 text-xs font-semibold text-primary">
                      Save about {savingPercent(plan?.monthly, plan?.yearly)}% against paying monthly
                    </p>
                  )}
                  {key === "family" && plan?.yearly && plan?.yearlyPerMonth && (
                    <p className="mt-1 text-xs font-semibold text-primary">
                      About {plan.yearlyPerMonth.replace("/month", " a month")}
                    </p>
                  )}
                </Cell>
              ))}
            </tr>
            <tr>
              <RowLabel>Books</RowLabel>
              {columns.map(({ key, plan }) => (
                <Cell key={key} highlight={key === "family"}>
                  {plan?.isFree ? (
                    <span className="text-foreground/85">The free books</span>
                  ) : plan?.booksLabel ? (
                    <span className="font-semibold text-foreground">{plan.booksLabel}</span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </Cell>
              ))}
            </tr>
            <tr>
              <RowLabel>Printables</RowLabel>
              {columns.map(({ key, plan }) => (
                <Cell key={key} highlight={key === "family"}>
                  {plan?.isFree ? (
                    <span className="text-foreground/85">{PRINTABLES.previews}</span>
                  ) : plan?.printablesAccess ? (
                    <span className="text-foreground/85">{PRINTABLES[plan.printablesAccess]}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Minus className="h-4 w-4" aria-hidden="true" /> Not set yet
                    </span>
                  )}
                </Cell>
              ))}
            </tr>
            <tr>
              <RowLabel>Child profiles</RowLabel>
              {columns.map(({ key, plan }) => (
                <Cell key={key} highlight={key === "family"}>
                  {plan?.childProfiles ? (
                    <span className="font-semibold text-foreground">{plan.childProfiles}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Minus className="h-4 w-4" aria-hidden="true" /> Not set yet
                    </span>
                  )}
                </Cell>
              ))}
            </tr>
            <tr>
              <RowLabel>What you get</RowLabel>
              {columns.map(({ key, plan }) => (
                <Cell key={key} highlight={key === "family"}>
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
                </Cell>
              ))}
            </tr>
            <tr>
              <RowLabel>Cancel</RowLabel>
              {columns.map(({ key, plan }) => (
                <Cell key={key} highlight={key === "family"}>
                  <span className="text-foreground/85">
                    {plan && !plan.isFree ? "Any time, from your account page" : "—"}
                  </span>
                </Cell>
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