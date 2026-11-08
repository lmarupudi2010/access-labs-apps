import React, { useEffect, useState } from "react";
import { Loader2, Users, Sparkles, TrendingUp, XCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

const TILES = [
  { key: "activeMembers", label: "Active members", icon: Users },
  { key: "trialsRunning", label: "Trials running", icon: Sparkles },
  { key: "trialToPaidRate", label: "Trial → paid", icon: TrendingUp, suffix: "%" },
  { key: "cancellations", label: "Cancellations", icon: XCircle },
];

// Membership numbers for admins. Every figure is counted server-side from the
// rows Base44 Payments writes, so nothing here is estimated on the client.
export default function AdminMemberships() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke("membershipStats", {});
        if (cancelled) return;
        if (res.data?.error) setError(res.data.error);
        else setData(res.data);
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.error || "Could not load membership stats");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="p-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8">
      <h1 className="font-display text-2xl font-extrabold text-foreground">Memberships</h1>
      <p className="mt-1 text-muted-foreground">
        Who is a member, who is trialing, and how the trial is converting.
      </p>

      {error ? (
        <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TILES.map(({ key, label, icon: Icon, suffix }) => {
          const value = data?.kpis?.[key];
          return (
            <div key={key} className="rounded-2xl border border-border bg-card p-5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              <p className="mt-3 text-2xl font-extrabold text-foreground">
                {value == null ? "—" : `${value}${suffix || ""}`}
              </p>
              <p className="text-sm text-muted-foreground">{label}</p>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Trial → paid is the share of started trials whose trial period has passed and whose
        membership is still active — it is not a projection.
      </p>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="px-4 py-3">Plan</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Started</th>
              <th scope="col" className="px-4 py-3">Trial ends</th>
              <th scope="col" className="px-4 py-3">Amount</th>
            </tr>
          </thead>
          <tbody>
            {(data?.rows || []).length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  No memberships yet.
                </td>
              </tr>
            ) : (
              (data?.rows || []).map((row) => (
                <tr key={row.id} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-3 font-semibold text-foreground">{row.plan}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        row.status === "trial"
                          ? "rounded-full bg-accent/20 px-2.5 py-1 text-xs font-bold text-accent-foreground"
                          : row.status === "active"
                            ? "rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary"
                            : "rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground"
                      }
                    >
                      {row.status === "trial" ? "Trial" : row.status === "active" ? "Active" : "Ended"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(row.startedAt)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(row.trialEndsAt)}</td>
                  <td className="px-4 py-3 text-foreground">{row.amount == null ? "—" : `$${Number(row.amount).toFixed(2)}`}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}