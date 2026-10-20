import React, { useState } from "react";
import { Crown, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { SUBSCRIPTIONS_ENABLED } from "@/lib/commerce";
import { startSubscriptionCheckout } from "@/lib/subscriptionCheckout";

// Reusable subscription button: starts checkout through Base44 Payments and redirects the
// buyer to the payment page. `plan` is "monthly" (default) or "annual"; `tier` is "all_access"
// (default) or "family_club".
export default function AllAccessButton({
  label = "Unlock All Access",
  plan = "monthly",
  tier = "all_access",
  className,
}) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const subscribe = async () => {
    if (!isAuthenticated) {
      base44.auth.redirectToLogin(window.location.pathname);
      return;
    }
    setLoading(true);
    try {
      const url = await startSubscriptionCheckout(plan, tier);
      if (url) {
        window.location.href = url;
      } else {
        toast({ title: "Couldn't start checkout", variant: "destructive" });
      }
    } catch (e) {
      toast({
        title:
          (e && e.response && e.response.data && e.response.data.error) ||
          "Checkout failed",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (!SUBSCRIPTIONS_ENABLED) {
    return (
      <button
        type="button"
        disabled
        title="All Access subscriptions aren't available yet."
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-muted text-muted-foreground font-semibold cursor-not-allowed"
      >
        <Crown className="w-5 h-5" /> All Access — coming soon
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={subscribe}
      disabled={loading}
      className={
        className ||
        "inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-foreground/90 text-background font-semibold hover:bg-foreground transition-colors disabled:opacity-50"
      }
    >
      {loading ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : (
        <Crown className="w-5 h-5" />
      )}
      {label}
    </button>
  );
}