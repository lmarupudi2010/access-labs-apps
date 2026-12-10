import React from "react";
import EntityManager from "@/components/admin/EntityManager";

const usd = (n) => `$${Number(n).toFixed(2)}`;
const inr = (n) => `₹${Math.round(Number(n)).toLocaleString("en-IN")}`;

// A price cell shows only what the record actually holds: the dollar figure and,
// when the record prices that term in rupees too, the rupee figure beside it.
// An unpriced term reads as a dash — nothing is filled in here.
function PriceCell({ dollar, rupee }) {
  const hasDollar = Number(dollar) > 0;
  const hasRupee = Number(rupee) > 0;
  if (!hasDollar && !hasRupee) return <span className="text-muted-foreground/40">—</span>;
  return (
    <span className="whitespace-nowrap">
      {hasDollar ? usd(dollar) : "—"}
      {hasRupee ? <span className="text-muted-foreground"> · {inr(rupee)}</span> : null}
    </span>
  );
}

const columns = [
  { key: "name", label: "Plan" },
  {
    key: "monthly_usd",
    label: "Monthly",
    render: (v, row) => <PriceCell dollar={row.monthly_usd} rupee={row.monthly_inr} />,
  },
  {
    key: "six_month_usd",
    label: "6 months",
    render: (v, row) => <PriceCell dollar={row.six_month_usd} />,
  },
  {
    key: "yearly_usd",
    label: "Yearly",
    render: (v, row) => <PriceCell dollar={row.yearly_usd} rupee={row.yearly_inr} />,
  },
  {
    key: "trial_days",
    label: "Free trial",
    render: (v) => (Number(v) > 0 ? `${v} days` : <span className="text-muted-foreground/40">—</span>),
  },
  {
    key: "features",
    label: "Features",
    render: (v) => (Array.isArray(v) ? v.filter(Boolean).length : 0),
  },
  { key: "is_active", label: "Active", type: "toggle" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "name", label: "Plan name", type: "text", required: true, helper: "Shown on the plan card and comparison table, e.g. 'Family Plus'." },
  { name: "monthly_usd", label: "Monthly price (USD)", type: "number", helper: "Leave empty when this term is not offered." },
  { name: "six_month_usd", label: "6-month price (USD)", type: "number", helper: "Leave empty when this term is not offered." },
  { name: "yearly_usd", label: "Yearly price (USD)", type: "number", helper: "Leave empty when this term is not offered." },
  { name: "monthly_inr", label: "Monthly price (INR)", type: "number", helper: "Rupees, shown to visitors in India. Empty falls back to the dollar price." },
  { name: "yearly_inr", label: "Yearly price (INR)", type: "number", helper: "Rupees, shown to visitors in India. Empty falls back to the dollar price." },
  { name: "trial_days", label: "Free trial (days)", type: "number", helper: "0 or empty means no free trial. Checkout collects the card and charges when the trial ends." },
  { name: "features", label: "Features", type: "lines", helper: "One feature per line, in the order they should be listed." },
  { name: "sort_order", label: "Order", type: "number", helper: "Lower numbers show first." },
  { name: "is_active", label: "Active", type: "boolean", helper: "Off hides this plan from every price list and from checkout, without deleting it." },
];

export default function AdminPlans() {
  return (
    <div className="p-8">
      <p className="mb-4 text-sm text-muted-foreground max-w-2xl">
        The membership tiers the site sells. Prices, trial length and features here are the figures
        every plan card, the comparison table and checkout use — a term left empty is simply not
        offered, and a plan switched off disappears from the site while keeping its record.
      </p>
      <EntityManager
        entityName="Plans"
        title="Plans"
        columns={columns}
        fields={fields}
        sortBy="sort_order"
        defaultValues={{ is_active: true }}
      />
    </div>
  );
}