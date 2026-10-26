import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";

// The Club's plans live in the Plans entity — one record per plan, read in sort_order — so
// names, prices and features all change without a code change. A visitor in India sees the
// rupee prices, everyone else the dollar prices. One currency per visitor, never both.
//
// Every term subscribes through the app's own /Checkout, built from the plan's record id and
// term, so there are no provider links to keep in step and the price charged is resolved
// server-side from this same record.
const TERMS = [
  {
    key: "monthly",
    label: "Monthly",
    usd: { price: "monthly_usd", cadence: "/month", unit: "/mo" },
    inr: { price: "monthly_inr", cadence: "/month", unit: "/mo" },
  },
  {
    key: "six_month",
    label: "Six months",
    // There is no six-month rupee price on the plan records, so this term is offered in
    // dollars only rather than quoting an amount that has no source.
    usd: { price: "six_month_usd", cadence: "/6 months", unit: "/6 months" },
    inr: null,
  },
  {
    key: "yearly",
    label: "Yearly",
    usd: { price: "yearly_usd", cadence: "/year", unit: "/yr" },
    inr: { price: "yearly_inr", cadence: "/year", unit: "/yr" },
  },
];

const usd = (amount) => `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
const inr = (amount) => `₹${Math.round(amount).toLocaleString("en-IN")}`;

function termsFor(plan, currency) {
  return TERMS.map((term) => {
    const local = currency === "INR" ? term.inr : term.usd;
    if (!local) return null;
    const amount = Number(plan[local.price]);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const price = currency === "INR" ? inr(amount) : usd(amount);
    return {
      key: term.key,
      label: term.label,
      price,
      currency,
      cadence: local.cadence,
      unit: local.unit,
      short: `${price}${local.unit}`,
    };
  }).filter(Boolean);
}

function decorate(plan, currency) {
  const terms = termsFor(plan, currency);
  const monthly = terms.find((term) => term.key === "monthly") || terms[0] || null;
  return {
    id: plan.id,
    name: String(plan.name || "").trim(),
    badge: String(plan.badge || "").trim(),
    features: (Array.isArray(plan.features) ? plan.features : []).filter(Boolean),
    // A stable key for the notify-me list, e.g. "read_along_club".
    tier: String(plan.name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, ""),
    terms,
    monthly,
    monthlyShort: monthly ? monthly.short : "",
  };
}

export default function usePlans() {
  const currency = useVisitorCurrency();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Plans
      .list({ sort: "sort_order", limit: 20 })
      .then((page) => { if (!cancelled) setRows((page && page.items) || []); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const plans = useMemo(() => rows.map((row) => decorate(row, currency)), [rows, currency]);

  return { plans, primary: plans[0] || null, currency, loading };
}