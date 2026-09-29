import React, { useEffect, useState } from "react";
import { Check, CreditCard, Headphones, Loader2, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { COMMERCE_ENABLED } from "@/lib/commerce";

// Compact purchase / owned state for catalog book cards. Replaces the dead
// buyUrl "Buy Now" link with a working Stripe checkout button.
export default function BookCardPurchase({ book }) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [state, setState] = useState("checking"); // checking | accessible | locked
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!book) return;
    if (book.isFree) {
      setState("accessible");
      return;
    }
    let cancelled = false;
    setState("checking");
    (async () => {
      try {
        const res = await base44.functions.invoke("verifyBookAccess", { bookId: book.id });
        if (cancelled) return;
        setState(res.data && res.data.hasAccess ? "accessible" : "locked");
      } catch {
        if (!cancelled) setState("locked");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [book]);

  const buy = async () => {
    if (!isAuthenticated) {
      base44.auth.redirectToLogin(window.location.pathname);
      return;
    }
    setLoading(true);
    try {
      const res = await base44.functions.invoke("createBookCheckout", { bookId: book.id });
      if (res.data && res.data.url) {
        window.location.href = res.data.url;
      } else {
        toast({ title: "Couldn't start checkout", variant: "destructive" });
      }
    } catch (e) {
      toast({
        title: (e && e.response && e.response.data && e.response.data.error) || "Checkout failed",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (state === "checking") {
    return (
      <span className="px-4 py-2 rounded-xl bg-muted text-muted-foreground text-sm font-semibold">
        …
      </span>
    );
  }

  if (state === "accessible") {
    return (
      <Link
        to={`/read-along/${book.id}`}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 transition-colors"
      >
        <Headphones className="w-4 h-4" /> Read
      </Link>
    );
  }

  // locked — while payments are not connected there is nothing to buy yet, so
  // the card shows an unavailable state instead of a checkout that cannot run.
  if (!COMMERCE_ENABLED) {
    return (
      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-muted text-muted-foreground text-sm font-semibold cursor-not-allowed">
        <Lock className="w-4 h-4" /> Coming soon
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={buy}
      disabled={loading}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
      Buy Now
    </button>
  );
}