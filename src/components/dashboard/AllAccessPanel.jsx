import React, { useEffect, useState } from "react";
import { Crown, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import AllAccessButton from "@/components/shared/AllAccessButton";
import { hasText } from "@/lib/homeUtils";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// All Access block on the Reading Dashboard: the plan, the price the site is set to, and a
// real subscribe button through Base44 Payments. A member whose subscription is already
// active sees their status instead of a second sales ask.
export default function AllAccessPanel({ setting }) {
  const [status, setStatus] = useState(null); // null while unknown | "active" | "none"
  const storeBuild = useStoreBuild();

  useEffect(() => {
    let cancelled = false;
    base44.entities.UserSubscription
      .filter({})
      .then((subs) => {
        if (cancelled) return;
        const now = new Date();
        const active = (subs || []).some(
          (s) => s.status === "active" && (!s.currentPeriodEnd || new Date(s.currentPeriodEnd) >= now)
        );
        setStatus(active ? "active" : "none");
      })
      .catch(() => { if (!cancelled) setStatus("none"); });
    return () => { cancelled = true; };
  }, []);

  if (status === null) return null;

  const planName = hasText(setting?.subscriptionPlanName)
    ? setting.subscriptionPlanName
    : "All Access Books";
  const price = Number.isFinite(setting?.subscriptionPrice)
    ? `$${Number(setting.subscriptionPrice).toFixed(2)}/month`
    : null;

  if (status === "active") {
    return (
      <div className="rounded-2xl border border-primary/30 bg-primary/5 px-5 py-4 mb-8 flex items-center gap-3">
        <Crown className="w-5 h-5 text-primary shrink-0" />
        <p className="font-semibold text-foreground">
          {planName} is active — every book and read-along is unlocked.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-accent/40 bg-accent/10 p-5 mb-8 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="font-bold text-foreground flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" /> {planName}
        </p>
        <p className="text-sm text-muted-foreground mt-1">
          Every original book, ad-free, with read-along narration{price && !storeBuild ? ` · ${price}` : ""}.
        </p>
      </div>
      {storeBuild ? <StoreBuildPriceNote /> : <AllAccessButton label={`Start ${planName}`} />}
    </div>
  );
}