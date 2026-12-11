import React from "react";
import { Link } from "react-router-dom";
import { Zap, Crown } from "lucide-react";
import { planCheckoutHref } from "@/lib/checkoutLinks";
import { topUpCheckoutHref } from "@/lib/bookCap";

const usd = (n) => `$${Number(n).toFixed(2)}`;

function resetDay(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "the 1st"
    : d.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
}

// What a member sees once their plan's monthly book cap is reached, built only
// from the server's readCap details: the count, when it resets, and the
// Recharge / Top up offers. A one-time top-up (Family Plus) comes first, with
// switching plans as the second choice; a per-member plan offers its upgrade.
// Every price is the plan record's own, and nothing is offered for a plan that
// is not active.
export default function ReadCapPrompt({ readCap, compact = false, className = "" }) {
  if (!readCap) return null;
  const { limit, scope, resetsAt, upgrade, topUp } = readCap;
  const who = scope === "family" ? "Your family has" : "You've";
  const BTN = "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition-colors min-h-[44px]";

  // Inside the reader: one slim line, like the free-week notice, with the first
  // offer. The full choice is on the book page and at the end of the sample.
  if (compact) {
    const href = topUp
      ? topUpCheckoutHref(topUp.planId)
      : upgrade && upgrade.monthlyUsd
        ? planCheckoutHref(upgrade.planId, "monthly")
        : "/membership";
    return (
      <div
        className={`rounded-xl border border-[#1C2B2B]/10 bg-white/85 px-4 py-1.5 text-center backdrop-blur ${className}`}
        data-testid="read-cap-prompt"
      >
        <p className="text-[13px] font-semibold text-[#1C2B2B]">
          {who} read {limit} books this month, so this is a sample.{" "}
          <Link
            to={href}
            data-testid="top-up-button"
            className="font-semibold text-[#2D6A6A] underline underline-offset-2"
          >
            {topUp || upgrade ? "Recharge / Top up" : "See the plans"}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-border bg-card p-4 text-left soft-shadow ${className}`}
      data-testid="read-cap-prompt"
    >
      <div className="font-bold text-foreground">
        {who} read {limit} books this month
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {readCap.planName ? `${readCap.planName} includes ${limit} books a month` : `Your plan includes ${limit} books a month`}
        {scope === "family" ? ", shared by the family" : ""}. Books you've already opened this
        month stay open, and the count starts again on {resetDay(resetsAt)}. This one opens as a
        sample until then.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {topUp && (
          <Link
            to={topUpCheckoutHref(topUp.planId)}
            data-testid="top-up-button"
            className={`${BTN} bg-accent text-accent-foreground hover:bg-accent/90`}
          >
            <Zap className="h-4 w-4" /> Recharge / Top up — {topUp.name} for the rest of{" "}
            {topUp.monthName} · {usd(topUp.amountUsd)}
          </Link>
        )}
        {upgrade && upgrade.monthlyUsd && (
          <Link
            to={planCheckoutHref(upgrade.planId, "monthly")}
            data-testid={topUp ? "switch-plan-button" : "top-up-button"}
            className={`${BTN} ${topUp ? "bg-muted text-foreground hover:bg-muted/70" : "bg-accent text-accent-foreground hover:bg-accent/90"}`}
          >
            {topUp ? <Crown className="h-4 w-4" /> : <Zap className="h-4 w-4" />}
            {topUp ? `Or switch to ${upgrade.name}` : `Recharge / Top up — move to ${upgrade.name}`} ·{" "}
            {usd(upgrade.monthlyUsd)}/month
          </Link>
        )}
        {upgrade && upgrade.yearlyUsd && (
          <Link
            to={planCheckoutHref(upgrade.planId, "yearly")}
            className={`${BTN} bg-muted text-foreground hover:bg-muted/70`}
          >
            {upgrade.name} yearly · {usd(upgrade.yearlyUsd)}/year
          </Link>
        )}
        {!topUp && !upgrade && (
          <Link to="/membership" className={`${BTN} bg-muted text-foreground hover:bg-muted/70`}>
            Membership plans
          </Link>
        )}
      </div>
      {upgrade && upgrade.booksLabel && (
        <p className="mt-2 text-xs text-muted-foreground">
          {upgrade.name} includes {upgrade.booksLabel.toLowerCase()}.
        </p>
      )}
    </div>
  );
}
