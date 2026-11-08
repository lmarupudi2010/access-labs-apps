import React from "react";
import { Link } from "react-router-dom";
import { Check, Sparkles } from "lucide-react";
import { planCheckoutHref } from "@/lib/checkoutLinks";

// "Save 32%" — computed from the plan's own two prices, never typed in.
export function yearlySavingPercent(monthly, yearly) {
  const m = Number(monthly);
  const y = Number(yearly);
  if (!Number.isFinite(m) || !Number.isFinite(y) || m <= 0 || y <= 0) return null;
  const full = m * 12;
  if (y >= full) return null;
  return Math.round((1 - y / full) * 100);
}

function money(n) {
  return `$${Number(n).toFixed(2).replace(/\.00$/, "")}`;
}

// The two membership cards. The yearly plan is the highlighted one, and its
// saving is calculated from the record's real monthly and yearly prices.
export default function PlanChooser({ plan }) {
  if (!plan) return null;
  const saving = yearlySavingPercent(plan.monthly_usd, plan.yearly_usd);
  const trialDays = Math.max(0, Math.floor(Number(plan.trial_days) || 0));
  const trialLabel = trialDays > 0 ? `${trialDays}-day free trial` : "No free trial";

  const cards = [
    {
      term: "monthly",
      title: "Monthly",
      price: money(plan.monthly_usd),
      period: "per month",
      note: `Then ${money(plan.monthly_usd)} a month, cancel any time.`,
      highlighted: false,
    },
    {
      term: "yearly",
      title: "Yearly",
      price: money(plan.yearly_usd),
      period: "per year",
      note: `Then ${money(plan.yearly_usd)} a year — about ${money(plan.yearly_usd / 12)} a month.`,
      highlighted: true,
    },
  ];

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      {cards.map((card) => (
        <div
          key={card.term}
          className={
            card.highlighted
              ? "relative rounded-3xl border-2 border-primary bg-card p-6 sm:p-8 soft-shadow-lg"
              : "relative rounded-3xl border border-border bg-card p-6 sm:p-8 soft-shadow"
          }
        >
          {card.highlighted && saving ? (
            <span className="absolute -top-3 left-6 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
              <Sparkles className="h-3.5 w-3.5" /> Save {saving}%
            </span>
          ) : null}
          <h3 className="font-display text-xl font-extrabold text-foreground">{card.title}</h3>
          <p className="mt-3 flex items-baseline gap-1.5">
            <span className="text-4xl font-extrabold text-foreground">{card.price}</span>
            <span className="text-sm font-semibold text-muted-foreground">{card.period}</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{card.note}</p>
          <ul className="mt-5 space-y-2 text-sm text-foreground/85">
            <li className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {trialLabel}, card required
            </li>
            <li className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Cancel any time, in two clicks
            </li>
          </ul>
          <Link
            to={planCheckoutHref(plan.id, card.term)}
            className={
              card.highlighted
                ? "mt-6 flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                : "mt-6 flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-border bg-background px-5 py-3 font-semibold text-foreground transition-colors hover:border-primary/40"
            }
          >
            {trialDays > 0 ? `Start my ${trialDays}-day free trial` : "Join now"}
          </Link>
        </div>
      ))}
    </div>
  );
}