import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Headphones, Lock, Loader2, CreditCard, Crown } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { formatDigitalPrice } from "@/lib/bookPricing";
import { COMMERCE_ENABLED, SUBSCRIPTIONS_ENABLED } from "@/lib/commerce";
import { startSubscriptionCheckout } from "@/lib/subscriptionCheckout";
import ClubKeyEntry from "@/components/club/ClubKeyEntry";
import BookPurchaseKeyEntry from "@/components/books/BookPurchaseKeyEntry";
import { usePreviewCountry } from "@/lib/previewMode";
import useGumroadOverlay from "@/hooks/useGumroadOverlay";
import useClubMembership from "@/hooks/useClubMembership";
import useClubPlans from "@/hooks/useClubPlans";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";

// Read-Along access control for the book detail page. Checks entitlement
// server-side via verifyBookAccess and shows the right state:
//  - external illustrated edition (readAlongUrl) -> opens external link as-is
//  - readAlongEnabled === false -> "coming soon"
//  - accessible (free / purchased / subscribed) -> "Read Along" primary button
//  - locked -> Buy + Subscribe panel (Stripe checkout)
export default function ReadAlongAccess({ book, pending = false }) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [state, setState] = useState("checking"); // checking | accessible | locked | disabled | pending
  const [lockReason, setLockReason] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(null); // 'buy' | 'subscribe' | null
  const club = useClubPlans();
  const { checking: clubChecking, verify: verifyClubKey, membershipLost } = useClubMembership({
    autoReverify: true,
  });
  // Prices in the visitor's own currency (₹ in India, $ everywhere else).
  const currency = useVisitorCurrency();
  // An admin previewing as a visitor sees the locked state a customer sees.
  const previewCountry = usePreviewCountry();
  // The book's Buy button is a real Gumroad link; this keeps the overlay in step with it.
  useGumroadOverlay(book?.buy_url);

  const checkAccess = useCallback(async () => {
    if (!book) return;
    if (book.readAlongEnabled === false) {
      setState("disabled");
      return;
    }
    setState("checking");
    try {
      const res = await base44.functions.invoke("verifyBookAccess", {
        bookId: book.id,
        previewVisitor: !!previewCountry,
      });
      setLockReason(res.data && res.data.reason);
      setState(res.data && res.data.hasAccess ? "accessible" : "locked");
    } catch {
      setState("locked");
    }
  }, [book, previewCountry]);

  useEffect(() => {
    checkAccess();
  }, [checkAccess]);

  const startCheckout = async (type) => {
    if (!isAuthenticated) {
      base44.auth.redirectToLogin(window.location.pathname);
      return;
    }
    setCheckoutLoading(type);
    try {
      if (type === "buy") {
        const res = await base44.functions.invoke("createBookCheckout", { bookId: book.id });
        if (res.data && res.data.url) {
          window.location.href = res.data.url;
        } else {
          toast({ title: "Couldn't start checkout", variant: "destructive" });
        }
      } else {
        const url = await startSubscriptionCheckout();
        if (url) {
          window.location.href = url;
        } else {
          toast({ title: "Couldn't start checkout", variant: "destructive" });
        }
      }
    } catch (e) {
      const errMsg = (e && e.response && e.response.data && e.response.data.error) || "Checkout failed";
      const stripeMissing = /not configured/i.test(errMsg);
      toast({
        title: stripeMissing ? "Payments not set up yet" : "Checkout failed",
        description: stripeMissing
          ? "The site owner needs to connect Stripe before purchases can be processed."
          : errMsg,
        variant: "destructive",
      });
    } finally {
      setCheckoutLoading(null);
    }
  };

  if (pending || state === "pending") {
    return (
      <span className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-accent/15 text-accent font-semibold">
        <Loader2 className="w-5 h-5 animate-spin" /> Verifying your access…
      </span>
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

  if (state === "accessible" && !membershipLost) {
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
  const clubInactive = membershipLost || lockReason === "club_inactive";
  return (
    <div className="rounded-2xl border border-border bg-muted/40 p-4">
      <div className="flex items-center gap-2 text-foreground font-bold mb-1">
        {expired ? <Crown className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        {expired ? "Subscription expired" : "Read-Along locked"}
      </div>
      <p className="text-sm text-muted-foreground mb-3">
        {clubInactive
          ? "Your Read-Along Club membership is no longer active. Rejoin to keep listening — your progress is saved."
          : expired
            ? "Your All Access subscription has ended. Renew to keep reading — your progress is saved."
            : "Buy this book or subscribe to unlock the read-along experience."}
      </p>
      <div className="flex flex-wrap gap-2 [&>*]:w-full [&>*]:justify-center [&>*]:min-h-[44px] sm:[&>*]:w-auto">
        <Link
          to="/club"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground font-semibold hover:bg-accent/90 transition-colors"
        >
          <Headphones className="w-4 h-4" /> Join the Club – {club.monthly.short}
        </Link>
        {expired && SUBSCRIPTIONS_ENABLED ? (
          <button
            type="button"
            onClick={() => startCheckout("subscribe")}
            disabled={checkoutLoading !== null}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {checkoutLoading === "subscribe" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
            Renew Subscription
          </button>
        ) : String(book.buy_url || "").trim() ? (
          <a
            href={String(book.buy_url).trim()}
            target="_blank"
            rel="noopener"
            data-gumroad-overlay-checkout="true"
            data-testid="buy-button"
            className="gumroad-button inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            <CreditCard className="w-4 h-4" /> Buy eBook + Read-Along – {formatDigitalPrice(book, currency)}
          </a>
        ) : !COMMERCE_ENABLED ? (
          <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-muted-foreground font-semibold cursor-not-allowed">
            <Lock className="w-4 h-4" /> Single book purchases open soon
          </span>
        ) : (
          <button
            type="button"
            onClick={() => startCheckout("buy")}
            disabled={checkoutLoading !== null}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {checkoutLoading === "buy" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
            Buy · {formatDigitalPrice(book, currency)}
          </button>
        )}
        {book.subscriptionEligible !== false && !expired && SUBSCRIPTIONS_ENABLED && (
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
      <div className="mt-4">
        <ClubKeyEntry
          isSignedIn={isAuthenticated}
          isActive={false}
          checking={clubChecking}
          verify={verifyClubKey}
          onActivated={checkAccess}
        />
      </div>
      <div className="mt-3">
        <BookPurchaseKeyEntry book={book} isSignedIn={isAuthenticated} onUnlocked={checkAccess} />
      </div>
    </div>
  );
}