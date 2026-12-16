import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Download, Loader2, XCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { fetchDigitalDownload } from "@/lib/digitalCheckout";
import { purchaseDestination } from "@/lib/checkout";
import { bookCheckoutHref, planCheckoutHref, productCheckoutHref } from "@/lib/checkoutLinks";
import { topUpCheckoutHref } from "@/lib/bookCap";
import RateInvite from "@/components/reviews/RateInvite";
import CheckoutStarterOptIn from "@/components/newsletter/CheckoutStarterOptIn";

// The buyer's return leg. Wix Payments sends the buyer back after a completed payment (and
// back to the "continue browsing" URL when they leave the page), so this reads the pending
// purchase our server stored, waits for the payments webhook to mark it paid, and then
// offers the thing that was bought. The webhook is the source of truth — closing this page
// never loses a purchase.
const POLL_MS = 3000;
const MAX_TRIES = 12;

// One purchase is counted once, even if the buyer refreshes the return page or
// the poll confirms it twice.
function trackPurchase(purchaseKey, row) {
  const storageKey = `accesslabs-purchase-counted:${purchaseKey}`;
  try {
    if (localStorage.getItem(storageKey)) return;
    localStorage.setItem(storageKey, "1");
  } catch {
    /* storage blocked — the purchase still counts, it may just repeat */
  }
  try {
    base44.analytics?.track({
      eventName: "purchase_completed",
      properties: {
        purchase_key: purchaseKey,
        amount: Number(row?.amount) || null,
        currency: row?.currency || "",
      },
    });
  } catch {}
}

const LINK = "inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold transition-colors";

function retryHref(dest) {
  if (dest.kind === "book") return bookCheckoutHref(dest.bookId);
  if (dest.kind === "plan") return planCheckoutHref(dest.planId, dest.term);
  if (dest.kind === "topup") return topUpCheckoutHref(dest.planId);
  if (dest.kind === "product") return productCheckoutHref(dest.productId);
  return "/shop";
}

export default function CheckoutReturn({ status, purchaseKey }) {
  const { toast } = useToast();
  const cancelled = status === "cancelled";
  const [state, setState] = useState(cancelled ? "cancelled" : "confirming");
  const [busy, setBusy] = useState(false);
  const [buyerEmail, setBuyerEmail] = useState("");
  const dest = purchaseDestination(purchaseKey);

  // Moving between return states inside the app (a retry, or back/forward) starts the panel
  // over, instead of leaving the previous state on screen.
  useEffect(() => {
    setState(cancelled ? "cancelled" : "confirming");
  }, [cancelled, purchaseKey]);

  useEffect(() => {
    if (cancelled || !purchaseKey) return;
    let stopped = false;
    let timer = null;
    let tries = 0;

    const check = async () => {
      try {
        const page = await base44.entities.Base44Purchase.filter(
          { productId: purchaseKey },
          { sort: "-created_date", limit: 1 }
        );
        const row = (page.items || [])[0];
        if (row && row.status === "awaiting_account") {
          if (!stopped) {
            setBuyerEmail(row.buyerEmail || "");
            setState("awaiting_account");
          }
          return true;
        }
        if (row && row.status === "paid") {
          if (!stopped) {
            setBuyerEmail(row.buyerEmail || "");
            setState("paid");
            // The server has confirmed the payment, so this is a real purchase.
            trackPurchase(purchaseKey, row);
          }
          return true;
        }
      } catch {
        /* keep waiting — the webhook may still be landing */
      }
      return false;
    };

    const run = async () => {
      const done = await check();
      if (done || stopped) return;
      tries += 1;
      if (tries >= MAX_TRIES) {
        setState("pending");
        return;
      }
      timer = setTimeout(run, POLL_MS);
    };

    timer = setTimeout(run, 1000);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [cancelled, purchaseKey]);

  const download = async () => {
    if (dest.kind !== "product") return;
    setBusy(true);
    try {
      const data = await fetchDigitalDownload(dest.productId);
      if (data && data.url) window.open(data.url, "_blank", "noopener,noreferrer");
      else toast({ title: (data && data.error) || "We couldn't open your download", variant: "destructive" });
    } catch {
      toast({ title: "We couldn't open your download", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (state === "cancelled") {
    return (
      <div className="rounded-2xl border border-border bg-muted/40 p-6">
        <div className="flex items-center gap-2 font-bold text-foreground">
          <XCircle className="w-5 h-5" /> Checkout cancelled
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Nothing was charged and your card was not billed. You can start again whenever you're ready.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={retryHref(dest)} className={`${LINK} bg-primary text-primary-foreground hover:bg-primary/90`}>
            Try again
          </Link>
          <Link to="/shop" className={`${LINK} bg-card border border-border text-foreground hover:border-primary/40`}>
            Back to the shop
          </Link>
        </div>
      </div>
    );
  }

  if (state === "paid") {
    return (
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6">
        <div className="flex items-center gap-2 font-bold text-foreground">
          <CheckCircle2 className="w-5 h-5 text-primary" /> Payment received — thank you
        </div>
        {dest.kind === "product" && (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              Your download is ready and stays in your account, so you can come back to it any time.
            </p>
            <button
              type="button"
              onClick={download}
              disabled={busy}
              className={`mt-4 ${LINK} bg-accent text-accent-foreground hover:bg-accent/90 disabled:opacity-60`}
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Download now
            </button>
            <div className="mt-3">
              <RateInvite to={`/catalog/digital/${dest.productId}`} label="Rate this product" />
            </div>
          </>
        )}
        {dest.kind === "book" && (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              This story's Read-Along is unlocked on your account.
            </p>
            <Link to={`/read-along/${dest.bookId}`} className={`mt-4 ${LINK} bg-accent text-accent-foreground hover:bg-accent/90`}>
              Open the Read-Along
            </Link>
            <div className="mt-3">
              <RateInvite to={`/books/${dest.bookId}`} label="Rate this book" />
            </div>
          </>
        )}
        {dest.kind === "topup" && (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              Your top-up is active — unlimited books for the whole account until the end of this
              month. Your plan itself doesn't change, and its monthly count starts fresh next month.
            </p>
            <Link to="/library" className={`mt-4 ${LINK} bg-accent text-accent-foreground hover:bg-accent/90`}>
              Keep reading
            </Link>
          </>
        )}
        {dest.kind === "plan" && (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              Your membership is active — every book's read-along is unlocked, with no key to enter.
            </p>
            <Link to="/library" className={`mt-4 ${LINK} bg-accent text-accent-foreground hover:bg-accent/90`}>
              Start reading
            </Link>
          </>
        )}
        <CheckoutStarterOptIn email={buyerEmail} />
      </div>
    );
  }

  if (state === "awaiting_account") {
    return (
      <div className="rounded-2xl border border-border bg-muted/40 p-6">
        <div className="flex items-center gap-2 font-bold text-foreground">
          <AlertTriangle className="w-5 h-5 text-accent" /> Payment received. Sign in to activate it
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          We have your payment{buyerEmail ? ` for ${buyerEmail}` : ""}, but no account uses that email yet. Sign in
          or create an account with the same email and it is added automatically.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/login" className={`${LINK} bg-primary text-primary-foreground hover:bg-primary/90`}>
            Sign in
          </Link>
          <Link to="/register" className={`${LINK} bg-card border border-border text-foreground hover:border-primary/40`}>
            Create an account
          </Link>
          <Link to="/contact" className={`${LINK} bg-muted text-foreground hover:bg-muted/70`}>
            Contact us
          </Link>
        </div>
      </div>
    );
  }

  if (state === "pending") {
    return (
      <div className="rounded-2xl border border-border bg-muted/40 p-6">
        <div className="flex items-center gap-2 font-bold text-foreground">
          <AlertTriangle className="w-5 h-5 text-accent" /> Still confirming your payment
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Your payment went through, but our records are taking a little longer to confirm it. It will
          unlock automatically — nothing else is needed from you. If you paid while signed out, sign in
          with the email you used and it will appear on your account.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/library" className={`${LINK} bg-card border border-border text-foreground hover:border-primary/40`}>
            Back to your library
          </Link>
          <Link to="/contact" className={`${LINK} bg-muted text-foreground hover:bg-muted/70`}>
            Contact us
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-muted/40 p-6">
      <div className="flex items-center gap-2 font-bold text-foreground">
        <Loader2 className="w-5 h-5 animate-spin text-primary" /> Confirming your payment…
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        This usually takes a few seconds. Your purchase is saved to your account automatically, so you
        can close this page and come back to it.
      </p>
    </div>
  );
}