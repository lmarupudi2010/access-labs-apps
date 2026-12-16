import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Headphones, Lock, Loader2, CreditCard, Crown } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { digitalPriceOf, formatUsd } from "@/lib/bookPrices";
import { usePreviewCountry } from "@/lib/previewMode";
import useClubMembership from "@/hooks/useClubMembership";
import { bookCheckoutHref } from "@/lib/checkoutLinks";
import { hasReadAlong } from "@/lib/bookFilters";
import ReadCapPrompt from "@/components/membership/ReadCapPrompt";
import { promoPassToken } from "@/lib/promoPass";

// Read-Along access control for the book detail page. Checks entitlement server-side via
// verifyBookAccess and shows the right state:
//  - external illustrated edition (readAlongUrl) -> opens external link as-is
//  - readAlongEnabled === false -> "coming soon"
//  - accessible (free / purchased / subscribed) -> "Read Along" primary button
//  - locked -> Buy this book + Subscribe, both through the app's own Base44 Payments checkout
export default function ReadAlongAccess({ book, pending = false }) {
  const { isAuthenticated } = useAuth();
  const [state, setState] = useState("checking"); // checking | accessible | locked | disabled | pending
  const [lockReason, setLockReason] = useState(null);
  const [readCap, setReadCap] = useState(null);
  const { membershipLost } = useClubMembership({ autoReverify: true });

  // An admin previewing as a visitor sees the locked state a customer sees.
  const previewCountry = usePreviewCountry();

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
        // The free-week pass this browser holds, exactly as the reader sends it,
        // so a family who redeemed the code is not shown the lock here.
        guestPassToken: promoPassToken(),
      });
      setLockReason(res.data && res.data.reason);
      setReadCap((res.data && res.data.readCap) || null);
      setState(res.data && res.data.hasAccess ? "accessible" : "locked");
    } catch {
      setState("locked");
    }
  }, [book, previewCountry]);

  useEffect(() => {
    checkAccess();
  }, [checkAccess]);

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
    // A book with no read-along edition on its record opens nothing, so no read
    // button is shown rather than a dead one.
    if (!hasReadAlong(book)) return null;
    return (
      <Link
        to={`/read-along/${book.id}`}
        className="inline-flex items-center gap-2 px-5 py-3 bg-accent text-accent-foreground font-semibold rounded-xl hover:bg-accent/90 soft-shadow"
      >
        <Headphones className="w-5 h-5" /> Read Along
      </Link>
    );
  }

  // The member's plan has used this month's books: the sample still opens, and
  // the prompt offers the top-up.
  if (lockReason === "book_limit_reached" && readCap && !membershipLost) {
    return (
      <div className="space-y-3">
        {hasReadAlong(book) && (
          <Link
            to={`/read-along/${book.id}`}
            className="inline-flex items-center gap-2 px-5 py-3 bg-muted text-foreground font-semibold rounded-xl hover:bg-muted/70"
          >
            <Headphones className="w-5 h-5" /> Read a sample
          </Link>
        )}
        <ReadCapPrompt readCap={readCap} />
      </div>
    );
  }

  // locked
  const expired = lockReason === "subscription_expired";
  const clubInactive = membershipLost || lockReason === "club_inactive";
  const digital = digitalPriceOf(book);
  const priceLabel = digital ? formatUsd(digital) : "";
  return (
    <div className="rounded-2xl border border-border bg-muted/40 p-4">
      <div className="flex items-center gap-2 text-foreground font-bold mb-1">
        {expired ? <Crown className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        {expired ? "Subscription expired" : "Read-Along locked"}
      </div>
      <p className="text-sm text-muted-foreground mb-3">
        {clubInactive
          ? "Your membership is no longer active. Rejoin to keep listening — your progress is saved."
          : expired
            ? "Your membership has ended. Renew to keep reading — your progress is saved."
            : "Join to keep reading — free for 7 days. Your first pages stay free to preview."}
      </p>
      <div className="flex flex-wrap gap-2 [&>*]:w-full [&>*]:justify-center [&>*]:min-h-[44px] sm:[&>*]:w-auto">
        <Link
          to="/membership"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground font-semibold hover:bg-accent/90 transition-colors"
        >
          <Headphones className="w-4 h-4" /> Join to keep reading — free for 7 days
        </Link>
        {expired ? (
          <Link
            to="/membership"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            <Crown className="w-4 h-4" /> Renew Subscription
          </Link>
        ) : (
          <Link
            to={bookCheckoutHref(book.id)}
            data-testid="buy-button"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            <CreditCard className="w-4 h-4" /> Buy Digital Read-Along Only
            {priceLabel ? ` · ${priceLabel}` : ""}
          </Link>
        )}
        {book.subscriptionEligible !== false && !expired && (
          <Link
            to="/membership"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foreground/90 text-background font-semibold hover:bg-foreground transition-colors"
          >
            <Crown className="w-4 h-4" /> Subscribe
          </Link>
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
      <p className="mt-3 text-xs text-muted-foreground">
        One purchase unlocks this story's Read-Along on your account — nothing to activate.
      </p>
    </div>
  );
}