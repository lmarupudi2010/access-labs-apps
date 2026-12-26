import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { planHrefForRecord } from "@/lib/checkoutLinks";
import { CACHE_KEYS, forgetCached, loadOnce } from "@/lib/visitCache";
import { booksLabel } from "@/lib/bookCap";
import { childProfilesForPlanName, isPublicCustomerPlan } from "@/lib/publicPlans";

// The membership tiers live in the Plans entity — one record per tier, read in
// sort_order — so names, prices, badges and features all change without a code
// change. Each tier offers a monthly and a yearly term; a visitor in India is
// quoted the rupee prices, everyone else the dollar prices. One currency per
// visitor, never both.
const CADENCE = { monthly: "/month", six_month: "/6 months", yearly: "/year" };

const usd = (n) => `$${n.toFixed(2)}`;
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

// The monthly equivalent of a yearly price: the yearly figure divided by twelve,
// never the monthly price multiplied up.
const perMonth = (price) =>
  price.currency === "INR"
    ? `₹${Math.round(price.amount / 12).toLocaleString("en-IN")}/month`
    : `$${(price.amount / 12).toFixed(2)}/month`;

// One term in the visitor's own currency: the record's rupee price for a
// visitor in India when it has one, its dollar price otherwise. A term the
// record does not price is simply not offered.
export function termPrice(plan, term, currency) {
  const inrAmount = Number(term === "yearly" ? plan.yearly_inr : term === "monthly" ? plan.monthly_inr : NaN);
  const usdAmount = Number(
    term === "yearly" ? plan.yearly_usd : term === "six_month" ? plan.six_month_usd : plan.monthly_usd
  );
  // No six-month rupee price is recorded, so a visitor in India is not quoted a
  // dollar amount for that term.
  if (term === "six_month" && currency === "INR") return null;
  if (currency === "INR" && Number.isFinite(inrAmount) && inrAmount > 0) {
    return { amount: inrAmount, label: inr(inrAmount), cadence: CADENCE[term], currency: "INR" };
  }
  if (Number.isFinite(usdAmount) && usdAmount > 0) {
    return { amount: usdAmount, label: usd(usdAmount), cadence: CADENCE[term], currency: "USD" };
  }
  return null;
}

function decorate(plan, currency) {
  const name = String(plan.name || "").trim();
  const monthly = termPrice(plan, "monthly", currency);
  const sixMonth = termPrice(plan, "six_month", currency);
  const yearly = termPrice(plan, "yearly", currency);
  const isFree = !monthly && !sixMonth && !yearly;
  const isSchool = /classroom|school/i.test(name);
  return {
    id: plan.id,
    name,
    badge: String(plan.badge || "").trim(),
    features: (Array.isArray(plan.features) ? plan.features : []).filter(Boolean),
    // A stable key for notify-me lists, e.g. "family_plus".
    tier: name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, ""),
    monthly,
    sixMonth,
    yearly,
    yearlyPerMonth: yearly ? perMonth(yearly) : "",
    trialDays: Math.max(0, Math.floor(Number(plan.trial_days) || 0)),
    // How many child profiles the tier allows, when the plan settings carry it.
    // Empty means it has not been set, and the comparison table says so.
    childProfiles: childProfilesForPlanName(name),
    // What the tier opens in the printables library: "previews" or "all".
    // Empty means it has not been decided, and the table says so.
    printablesAccess: String(plan.printables_access || "").trim(),
    monthlyShort: monthly ? `${monthly.label}${monthly.cadence}` : "",
    hrefs: {
      monthly: planHrefForRecord(plan, "monthly", currency),
      six_month: planHrefForRecord(plan, "six_month", currency),
      yearly: planHrefForRecord(plan, "yearly", currency),
    },
    // A tier with no price at all is the free one.
    isFree,
    // Classroom is sold as a yearly licence and is opened from the schools page.
    isSchool,
    // The paid tiers' monthly book allowance, from monthly_book_limit and
    // cap_scope: "100 books a month", "… shared by the family", "Unlimited books".
    booksLabel: isFree || isSchool ? "" : booksLabel(plan),
  };
}

export default function usePlans() {
  const currency = useVisitorCurrency();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    // Read once for the visit: the Shop, the membership page and the dashboard
    // all read the same plan list rather than asking the server again each time.
    loadOnce(CACHE_KEYS.plans, () => base44.entities.Plans.list({ sort: "sort_order", limit: 20 }))
      // A retired tier keeps its record but is never rendered: is_active false
      // hides it from every price list the site shows.
      .then((page) => {
        if (cancelled) return;
        const items = Array.isArray(page) ? page : (page && page.items) || [];
        // Premium and Unlimited stay active for people who already pay. New
        // customers see Free, Reader and Family Plus, plus the classroom licence.
        setRows(items.filter((row) => row.is_active !== false && isPublicCustomerPlan(row)));
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setRows([]);
        setError(true);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [attempt]);

  const plans = useMemo(() => rows.map((row) => decorate(row, currency)), [rows, currency]);

  return {
    plans,
    primary: plans.find((p) => !p.isFree && !p.isSchool) || plans[0] || null,
    currency,
    loading,
    error,
    retry: () => {
      forgetCached(CACHE_KEYS.plans);
      setAttempt((n) => n + 1);
    },
  };
}