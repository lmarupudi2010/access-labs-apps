import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowLeft, Lock, Loader2, LogIn, UserPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import OrderSummary from "@/components/checkout/OrderSummary";
import CheckoutReturn from "@/components/checkout/CheckoutReturn";
import { checkoutErrorMessage, checkoutRequest, loadCheckoutItem, requestFromKey, startCheckout } from "@/lib/checkout";
import { sellerLine } from "@/lib/businessLine";
import { useAuth } from "@/lib/AuthContext";
import { requiresSignIn, signInHref } from "@/lib/checkoutSignIn";
import { applySeo } from "@/lib/seo";

// The one checkout for the whole store, at /Checkout: Base44 Payments is the only
// purchasing system, so products, books and club plans all start here.
//
//   /Checkout?product=<DigitalProduct id>        one paid download
//   /Checkout?book=<Book id>                     one book's eBook + Read-Along
//   /Checkout?plan=<Plans id>&term=monthly|yearly|six_month
//   /Checkout?topup=<Plans id>                   one-time rest-of-the-month top-up
//
// The query names the record only — the amount is always resolved on the server. Nothing is
// created until the buyer presses the pay button. The payments page returns the buyer here with ?status=success|cancelled, and the purchase
// that was stored before the redirect is confirmed by the payments webhook.
export default function Checkout() {
  const [params] = useSearchParams();
  const location = useLocation();
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const { setting, loading: settingLoading } = useSiteSetting();
  const paramString = params.toString();
  const request = useMemo(
    // On the way back the query names the purchase key, not the original parameters.
    () => checkoutRequest(params) || requestFromKey(params.get("for")),
    [paramString] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const returnStatus = params.get("status");
  const purchaseKey = params.get("for") || (request ? request.key : "");
  const [item, setItem] = useState(null);
  const [itemLoaded, setItemLoaded] = useState(false);
  const [problem, setProblem] = useState(null);
  const [starting, setStarting] = useState(false);
  const needsSignIn = !returnStatus && requiresSignIn(request) && !isLoadingAuth && !isAuthenticated;
  const returnTo = location.pathname + location.search;

  useEffect(() => {
    let cancelled = false;
    setItemLoaded(false);
    loadCheckoutItem(request).then((next) => {
      if (cancelled) return;
      setItem(next);
      setItemLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [request]);

  useEffect(() => {
    const name = item?.title ? `Checkout · ${item.title}` : "Checkout";
    applySeo({
      title: name,
      description: item?.title ? `Checkout for ${item.title}.` : "Checkout for this Access Labs Apps purchase.",
      path: "/checkout",
    });
  }, [item?.title]);

  // Opening this page only shows what is being bought. The payment session, and the
  // pending purchase it stores, are created when the buyer presses the pay button, so
  // crawlers, link previews and reloads never leave purchase rows behind.
  useEffect(() => {
    if (returnStatus) return;
    if (!request) {
      setProblem("We couldn't tell what you'd like to buy. Open the item's page and press Buy again.");
      return;
    }
    // A plan term with no stored price must not start a charge. That includes
    // a yearly link when yearly_usd is empty, and an INR link with no rupee amount.
    if (itemLoaded && item?.blocked) {
      setProblem(item.blocked);
      return;
    }
    if (request.kind === "plan" && itemLoaded && !item?.amount) {
      setProblem(item?.blocked || "This plan has no price for that term yet, so this checkout cannot start.");
    }
  }, [request, returnStatus, item, itemLoaded]);

  async function handlePay() {
    if (!request || starting || needsSignIn) return;
    setStarting(true);
    try {
      const redirectUrl = await startCheckout(request.payload);
      if (!redirectUrl) {
        setProblem("We couldn't start checkout. Please try again.");
        setStarting(false);
        return;
      }
      // The session exists, so the buyer really started a checkout. Recorded
      // before the redirect; the payment page itself is outside the app.
      try {
        base44.analytics?.track({
          eventName: "checkout_started",
          properties: { kind: request.kind, item_id: request.id, purchase_key: request.key },
        });
      } catch {}
      window.location.assign(redirectUrl);
    } catch (error) {
      setProblem(checkoutErrorMessage(error));
      setStarting(false);
    }
  }

  const payReady =
    !!request && !item?.blocked && (request.kind !== "plan" || (itemLoaded && !!item?.amount)) && !(requiresSignIn(request) && isLoadingAuth);

  useEffect(() => {
    const name = item?.title ? `Checkout: ${item.title}` : "Checkout";
    applySeo({ title: `${name} | Access Labs Apps`, description: "Checkout for Access Labs Apps.", path: "/checkout" });
  }, [item?.title]);

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-2xl py-12">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/shop" className="hover:text-primary">
            Shop
          </Link>
          <span>/</span>
          <span className="text-foreground font-medium">Checkout</span>
        </nav>

        <h1 className="font-display text-3xl md:text-4xl font-extrabold text-foreground">
          {returnStatus ? "Your purchase" : "Checkout"}
        </h1>
        <p className="mt-2 text-muted-foreground inline-flex items-center gap-2">
          <Lock className="w-4 h-4 text-primary" />
          Payment is handled by Base44 Payments on its own secure page.
        </p>

        <div className="mt-8 space-y-6">
          <OrderSummary item={item} />
          {/* Who the buyer is buying from, named with the business's own city. */}
          <p className="mt-3 text-center text-xs text-muted-foreground">Sold by {sellerLine(setting)}</p>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            By continuing you agree to our{" "}
            <Link to="/terms" className="underline underline-offset-2">
              Terms of Use
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </p>

          {returnStatus ? (
            <CheckoutReturn status={returnStatus} purchaseKey={purchaseKey} />
          ) : problem ? (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
              <div className="font-bold text-foreground">Checkout couldn't start</div>
              <p className="mt-2 text-sm text-muted-foreground">{problem}</p>
              <Link
                to="/shop"
                className="mt-4 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Back to the shop
              </Link>
            </div>
          ) : needsSignIn ? (
            <div className="rounded-2xl border border-border bg-muted/40 p-6">
              <div className="font-bold text-foreground">Sign in to start your membership</div>
              <p className="mt-2 text-sm text-muted-foreground">
                A membership is added to your account, so please sign in or create a free account first.
                You'll come straight back here to finish. Nothing is charged until you confirm on the payment page.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  to={signInHref("/login", returnTo)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                >
                  <LogIn className="w-4 h-4" /> Sign in
                </Link>
                <Link
                  to={signInHref("/register", returnTo)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-card border border-border text-foreground font-semibold hover:border-primary/40 transition-colors"
                >
                  <UserPlus className="w-4 h-4" /> Create an account
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-border bg-muted/40 p-6">
              <button
                type="button"
                onClick={handlePay}
                disabled={!payReady || starting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {starting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" /> Taking you to secure checkout…
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    {item?.amount ? `Continue to secure payment · ${item.amount}` : "Continue to secure payment"}
                  </>
                )}
              </button>
              <p className="mt-3 text-sm text-muted-foreground text-center">
                {starting
                  ? "If nothing happens, check that pop-ups and redirects are allowed, then press the button again."
                  : "You'll enter your payment details on the next page. Nothing is charged until you confirm there."}
              </p>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}