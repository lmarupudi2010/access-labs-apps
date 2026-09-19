import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Headphones, Lock, Sparkles, ExternalLink, Loader2, CreditCard, Crown } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { hasText } from "@/lib/homeUtils";
import { isHttpUrl } from "@/lib/sanitize";
import { useToast } from "@/components/ui/use-toast";
import { fetchReadAlongUrl } from "@/lib/readAlongToken";

// Read-Along access control for the book detail page. Checks entitlement
// server-side via verifyBookAccess and shows the right state:
//  - external illustrated edition (readAlongUrl) -> opens external link as-is
//  - readAlongEnabled === false -> "coming soon"
//  - accessible (free / purchased / subscribed) -> "Read Along" primary button
//  - locked -> Buy + Subscribe panel (Stripe checkout)
export default function ReadAlongAccess({ book }) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [state, setState] = useState("checking"); // checking | accessible | locked | disabled
  const [lockReason, setLockReason] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(null); // 'buy' | 'subscribe' | null
  const [tokenLoading, setTokenLoading] = useState(false);

  useEffect(() => {
    if (!book) return;
    if (isHttpUrl(book.readAlongUrl)) return; // external — rendered below, no check needed
    if (book.readAlongEnabled === false) {
      setState("disabled");
      return;
    }
    let cancelled = false;
    setState("checking");
    (async () => {
      try {
        const res = await base44.functions.invoke("verifyBookAccess", { bookId: book.id });
        if (cancelled) return;
        setLockReason(res.data && res.data.reason);
        setState(res.data && res.data.hasAccess ? "accessible" : "locked");
      } catch {
        if (!cancelled) setState("locked");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [book]);

  const startCheckout = async (type) => {
    if (!isAuthenticated) {
      base44.auth.redirectToLogin(window.location.pathname);
      return;
    }
    setCheckoutLoading(type);
    try {
      const fn = type === "buy" ? "createBookCheckout" : "createSubscriptionCheckout";
      const payload = type === "buy" ? { bookId: book.id } : {};
      const res = await base44.functions.invoke(fn, payload);
      if (res.data && res.data.url) {
        window.location.href = res.data.url;
      } else {
        toast({ title: "Couldn't start checkout", variant: "destructive" });
      }
    } catch (e) {
      toast({ title: (e && e.response && e.response.data && e.response.data.error) || "Checkout failed", variant: "destructive" });
    } finally {
      setCheckoutLoading(null);
    }
  };

  // External illustrated edition — mint a gated token, then open the signed URL.
  const openExternal = async () => {
    setTokenLoading(true);
    try {
      const url = await fetchReadAlongUrl(book.id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast({
        title: e && e.message === "no_entitlement" ? "Sign in or unlock this book to read along" : "Couldn't open read-along",
        variant: "destructive",
      });
    } finally {
      setTokenLoading(false);
    }
  };
  if (isHttpUrl(book.readAlongUrl)) {
    return (
      <button
        type="button"
        onClick={openExternal}
        disabled={tokenLoading}
        className="inline-flex items-center gap-2 px-5 py-3 bg-accent text-accent-foreground font-semibold rounded-xl hover:bg-accent/90 soft-shadow disabled:opacity-60"
      >
        {tokenLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
        Read Along — Illustrated <ExternalLink className="w-4 h-4 opacity-70" />
      </button>
    );
  }

  if (state === "checking") {
    return (
      <span className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-muted text-muted-foreground font-semibold">
        <Loader2 className="w-5 h-5 animate-spin" /> Checking access…
      </span>
    );
  }

  if (state === "disabled") {
    return (
      <span className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-muted text-muted-foreground font-semibold cursor-not-allowed">
        <Headphones className="w-5 h-5" /> Read-Along coming soon
      </span>
    );
  }

  if (state === "accessible") {
    return (
      <Link
        to={`/read-along/${book.id}`}
        className="inline-flex items-center gap-2 px-5 py-3 bg-accent text-accent-foreground font-semibold rounded-xl hover:bg-accent/90 soft-shadow"
      >
        <Headphones className="w-5 h-5" /> Read Along
      </Link>
    );
  }

  // locked
  const expired = lockReason === "subscription_expired";
  return (
    <div className="rounded-2xl border border-border bg-muted/40 p-4">
      <div className="flex items-center gap-2 text-foreground font-bold mb-1">
        {expired ? <Crown className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        {expired ? "Subscription expired" : "Read-Along locked"}
      </div>
      <p className="text-sm text-muted-foreground mb-3">
        {expired
          ? "Your All Access subscription has ended. Renew to keep reading — your progress is saved."
          : "Buy this book or subscribe to unlock the read-along experience."}
      </p>
      <div className="flex flex-wrap gap-2">
        {expired ? (
          <button
            type="button"
            onClick={() => startCheckout("subscribe")}
            disabled={checkoutLoading !== null}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {checkoutLoading === "subscribe" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
            Renew Subscription
          </button>
        ) : (
          <button
            type="button"
            onClick={() => startCheckout("buy")}
            disabled={checkoutLoading !== null}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {checkoutLoading === "buy" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
            Buy · {book.price != null ? `$${book.price}` : "—"}
          </button>
        )}
        {book.subscriptionEligible !== false && !expired && (
          <button
            type="button"
            onClick={() => startCheckout("subscribe")}
            disabled={checkoutLoading !== null}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foreground/90 text-background font-semibold hover:bg-foreground transition-colors disabled:opacity-50"
          >
            {checkoutLoading === "subscribe" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
            Subscribe
          </button>
        )}
        {!isAuthenticated && (
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );
}