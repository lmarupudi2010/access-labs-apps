import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Lock, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import OrderSummary from "@/components/checkout/OrderSummary";
import CheckoutReturn from "@/components/checkout/CheckoutReturn";
import { checkoutErrorMessage, checkoutRequest, loadCheckoutItem, requestFromKey, startCheckout } from "@/lib/checkout";
import { sellerLine } from "@/lib/businessLine";

// The one checkout for the whole store, at /Checkout: Base44 Payments is the only
// purchasing system, so products, books and club plans all start here.
//
//   /Checkout?product=<DigitalProduct id>        one paid download
//   /Checkout?book=<Book id>                     one book's eBook + Read-Along
//   /Checkout?plan=<Plans id>&term=monthly|yearly|six_month
//   /Checkout?topup=<Plans id>                   one-time rest-of-the-month top-up
//
// The query names the record only — the amount is always resolved on the server. The
// payments page returns the buyer here with ?status=success|cancelled, and the purchase
// that was stored before the redirect is confirmed by the payments webhook.
export default function Checkout() {
  const [params] = useSearchParams();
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
  const [problem, setProblem] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadCheckoutItem(request).then((next) => {
      if (!cancelled) setItem(next);
    });
    return () => {
      cancelled = true;
    };
  }, [request]);

  // Start the session as soon as the page opens, then hand the buyer to the payment page.
  useEffect(() => {
    if (returnStatus) return;
    if (!request) {
      setProblem("We couldn't tell what you'd like to buy. Open the item's page and press Buy again.");
      return;
    }
    let cancelled = false;
    (async () => {
      // A plan term with no stored price must not start a charge. That includes
      // a yearly link when yearly_usd is empty, and an INR link with no rupee amount.
      if (request.kind === "plan") {
        const summary = await loadCheckoutItem(request);
        if (cancelled) return;
        if (!summary?.amount) {
          setItem(summary);
          setProblem(summary?.blocked || "This plan has no price for that term yet, so this checkout cannot start.");
          return;
        }
      }
      try {
        const redirectUrl = await startCheckout(request.payload);
        if (cancelled) return;
        if (!redirectUrl) {
          setProblem("We couldn't start checkout. Please try again.");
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
        if (!cancelled) setProblem(checkoutErrorMessage(error));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [request, returnStatus]);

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
          ) : (
            <div className="rounded-2xl border border-border bg-muted/40 p-6">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Loader2 className="w-5 h-5 animate-spin text-primary" /> Taking you to secure checkout…
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                If nothing happens, check that pop-ups and redirects are allowed, then start again.
              </p>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}