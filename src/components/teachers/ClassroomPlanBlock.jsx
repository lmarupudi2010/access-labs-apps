import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Users } from "lucide-react";

const usd = (n) => `$${Number(n).toFixed(2)}`;

// The classroom tier's two prices, read from the "Classroom" plan record. An
// admin fills them in Admin → Site. Both must be filled in before anything is
// shown: while either is empty this block renders nothing at all, so the page
// never quotes a price nobody has published.
export default function ClassroomPlanBlock({ className = "mt-12" }) {
  const [plan, setPlan] = useState(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Plans
      .list("sort_order", 50)
      .then((rows) => {
        if (cancelled) return;
        const list = rows?.items || rows || [];
        const found = list.find((p) => String(p.name || "").trim().toLowerCase() === "classroom");
        setPlan(found || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const monthly = Number(plan?.monthly_usd);
  const yearly = Number(plan?.yearly_usd);
  const hasMonthly = Number.isFinite(monthly) && monthly > 0;
  const hasYearly = Number.isFinite(yearly) && yearly > 0;
  if (!hasMonthly || !hasYearly) return null;

  return (
    <section className={`rounded-3xl border border-border bg-card p-6 md:p-8 ${className}`}>
      <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
        <Users className="h-3.5 w-3.5" aria-hidden="true" /> Classroom plan
      </span>
      <h2 className="mt-3 font-display text-2xl font-extrabold text-foreground">
        One licence for your whole class
      </h2>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
        {hasMonthly && (
          <div className="rounded-2xl border border-border bg-background p-4">
            <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Monthly</dt>
            <dd className="mt-1 text-2xl font-extrabold text-foreground">
              {usd(monthly)} <span className="text-sm font-semibold text-muted-foreground">/ month</span>
            </dd>
          </div>
        )}
        {hasYearly && (
          <div className="rounded-2xl border border-border bg-background p-4">
            <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Yearly</dt>
            <dd className="mt-1 text-2xl font-extrabold text-foreground">
              {usd(yearly)} <span className="text-sm font-semibold text-muted-foreground">/ year</span>
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}