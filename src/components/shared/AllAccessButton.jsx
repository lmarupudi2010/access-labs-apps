import React, { useState } from "react";
import { Crown, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { COMMERCE_ENABLED } from "@/lib/commerce";

// Reusable "All Access" subscription checkout button. Calls
// createSubscriptionCheckout and redirects to Stripe.
export default function AllAccessButton({
  label = "Unlock All Access",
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
      const res = await base44.functions.invoke("createSubscriptionCheckout", {});
      if (res.data && res.data.url) {
        window.location.href = res.data.url;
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

  if (!COMMERCE_ENABLED) {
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