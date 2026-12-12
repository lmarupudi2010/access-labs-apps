import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, CreditCard, Loader2, Receipt } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useMembership } from "@/hooks/useMembership";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

function money(amount, currency) {
  const symbol = currency === "INR" ? "₹" : "$";
  return `${symbol}${Number(amount).toFixed(2)}`;
}

const STATUS_LABEL = {
  trialing: { text: "Free trial", tone: "bg-accent/20 text-accent-foreground" },
  active: { text: "Active", tone: "bg-primary/10 text-primary" },
  ended: { text: "Ended", tone: "bg-muted text-muted-foreground" },
  none: { text: "No membership", tone: "bg-muted text-muted-foreground" },
};

// The member's own page: plan, trial end, payments recorded by this app, and a
// plain two-click cancel. Nothing here can change a price or a charge — it reads
// the records Base44 Payments wrote and cancels through the provider.
export default function Account() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const { membership, loading } = useMembership();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const cancel = async () => {
    setCancelling(true);
    try {
      const res = await base44.functions.invoke("cancelMembership", {});
      if (res.data?.error) throw new Error(res.data.error);
      toast({
        title: res.data?.immediate ? "Membership cancelled" : "Membership cancelled",
        description: res.data?.immediate
          ? "Your access has ended. You can join again whenever you like."
          : "Auto-renewal is off. You keep access until the period you have paid for ends.",
      });
      setConfirming(false);
      queryClient.invalidateQueries();
      window.location.reload();
    } catch (err) {
      toast({
        title: "We couldn't cancel it",
        description: err?.response?.data?.error || err?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setCancelling(false);
    }
  };

  if (settingLoading || loading) return <PageLoader />;

  const status = membership?.status || "none";
  const isTrial = status === "trialing";
  const isActive = status === "active";
  const badge = STATUS_LABEL[status] || STATUS_LABEL.none;
  const termLabel = membership?.term === "yearly" ? "yearly" : membership?.term === "monthly" ? "monthly" : null;
  const price = membership?.priceAmount;
  const currency = membership?.currency || "USD";

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-3xl py-10">
        <h1 className="font-display text-3xl font-extrabold text-foreground md:text-4xl">My account</h1>
        <p className="mt-2 text-muted-foreground">Your membership, your payments, and one-click ways to change them.</p>

        <section className="mt-8 rounded-3xl border border-border bg-card p-6 soft-shadow">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Current plan</p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-foreground">
                {membership?.planName || "No membership yet"}
              </h2>
              {isActive || isTrial ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  {price ? `${money(price, currency)} ${termLabel === "yearly" ? "a year" : "a month"}` : "Membership"}
                  {termLabel ? `, billed ${termLabel}` : ""}
                </p>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">
                  {status === "ended"
                    ? "Your membership has ended. Anything you bought on its own is still yours."
                    : null}
                </p>
              )}
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.tone}`}>{badge.text}</span>
          </div>

          {isTrial && (
            <div className="mt-5 rounded-2xl border border-accent/40 bg-accent/10 p-4 text-sm">
              <p className="font-bold text-foreground">
                Free trial ends {formatDate(membership.trialEndsAt)}
              </p>
              <p className="mt-1 text-muted-foreground">
                {price
                  ? `Your first payment of ${money(price, currency)} is taken on that date, then ${termLabel === "yearly" ? "every year" : "every month"}.`
                  : "Your first payment is taken on that date."}{" "}
                Cancel before then and you are not charged.
              </p>
            </div>
          )}

          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Member since</dt>
              <dd className="mt-1 text-foreground">{formatDate(membership?.startedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                {isTrial ? "First payment" : "Billing"}
              </dt>
              <dd className="mt-1 text-foreground">
                {isTrial ? formatDate(membership?.trialEndsAt) : termLabel ? `Every ${termLabel === "yearly" ? "year" : "month"}` : "—"}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/membership"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-5 py-2.5 font-semibold text-foreground hover:border-primary/40"
            >
              {isActive || isTrial ? "See plans" : "Join the membership"}
            </Link>
            {(isActive || isTrial) && membership?.autoRenews === false && (
              <p className="inline-flex min-h-[44px] items-center text-sm font-semibold text-foreground">
                {membership?.accessEndsAt
                  ? `Cancelled. Your access runs until ${formatDate(membership.accessEndsAt)}.`
                  : "Cancelled. Your access runs until the period you have paid for ends."}
              </p>
            )}
            {(isActive || isTrial) && membership?.autoRenews !== false && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border px-5 py-2.5 font-semibold text-destructive hover:bg-destructive/5"
              >
                Cancel membership
              </button>
            )}
          </div>

          {isActive || isTrial ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Switching between monthly and yearly means cancelling here and joining again on the
              plan you want — Base44 Payments has no direct plan-change call, so we will not charge
              you twice by pretending otherwise.
            </p>
          ) : null}

          {confirming && (
            <div className="mt-5 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
              <p className="flex items-start gap-2 font-bold text-foreground">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                Cancel your membership?
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {isTrial
                  ? "You are still in the free trial, so you will not be charged. Access ends when the trial would have ended."
                  : "You keep access until the end of the period you have already paid for. Nothing else is charged."}
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={cancel}
                  disabled={cancelling}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-destructive px-5 py-2.5 font-semibold text-destructive-foreground disabled:opacity-60"
                >
                  {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Yes, cancel my membership
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-5 py-2.5 font-semibold text-foreground"
                >
                  Keep my membership
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="mt-10">
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-foreground">
            <Receipt className="h-5 w-5 text-primary" /> Payments
          </h2>
          {membership?.invoices?.length ? (
            <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                    <th scope="col" className="px-4 py-3">Date</th>
                    <th scope="col" className="px-4 py-3">What</th>
                    <th scope="col" className="px-4 py-3">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {membership.invoices.map((row) => (
                    <tr key={row.id} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(row.date)}</td>
                      <td className="px-4 py-3 text-foreground">{row.label}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{money(row.amount, row.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              No payments recorded on this account yet. During a free trial nothing is charged.
            </p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            These are the payments this app recorded for your account. Your card receipt comes from
            Base44 Payments by email.
          </p>
        </section>

        <p className="mt-10 text-sm text-muted-foreground">
          <Link to="/books" className="font-semibold text-primary hover:underline">Browse the library</Link>
          {" · "}
          <Link to="/settings" className="font-semibold text-primary hover:underline">Profile settings</Link>
        </p>
      </div>
    </PageShell>
  );
}