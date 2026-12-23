import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Download, Loader2, Wrench } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { useMyPurchases } from "@/hooks/useMyPurchases";
import { fetchDigitalDownload } from "@/lib/digitalCheckout";
import { isOwnSiteHref, productCheckoutHref } from "@/lib/checkoutLinks";
import { formatProductPrice } from "@/lib/digitalProducts";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// The paid-product control, used by the Shop grid and the paid product cards: one place decides
// every state a paid product can be in.
//   owned                       → Download, a short-lived link minted server-side
//   pending                     → "Confirming payment…" while the payments webhook lands
//   on_sale                     → Buy, through the app's own /Checkout
//   coming_soon / build_pending → the matching label, with no buy button
// A record that still carries an external buy_url keeps working as an optional override.
// The price shown is the record's own price_usd — the figure the server charges — or the
// record's rupee price for a visitor in India who has one.
export default function DigitalBuyButton({ product, className = "" }) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { rows, owned, pending, refresh } = useMyPurchases();
  const currency = useVisitorCurrency();
  const storeBuild = useStoreBuild();
  const [busy, setBusy] = useState(false);
  const watching = useRef(false);

  const state =
    rows === null ? "checking" : owned(product.id) ? "owned" : pending(product.id) ? "pending" : "buy";
  // A buy_url that points back at this site's own checkout is not an outside shop: Buy
  // then starts the in-app checkout for this record, in this tab.
  const storedBuyUrl = String(product.buy_url || "").trim();
  const external = isOwnSiteHref(storedBuyUrl) ? "" : storedBuyUrl;
  const status = String(product.status || "");
  const price = formatProductPrice(product, currency);

  // The webhook that marks a purchase paid usually lands within seconds of the buyer's return.
  useEffect(() => {
    if (state !== "pending" || watching.current) return;
    watching.current = true;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries > 10) {
        clearInterval(timer);
        watching.current = false;
        return;
      }
      refresh();
    }, 4000);
    return () => {
      clearInterval(timer);
      watching.current = false;
    };
  }, [state, refresh]);

  const buy = () => {
    // The purchase is saved to the buyer's account, so a signed-out visitor signs in first.
    if (!isAuthenticated) {
      base44.auth.redirectToLogin(window.location.pathname);
      return;
    }
    navigate(productCheckoutHref(product.id));
  };

  const download = async () => {
    setBusy(true);
    try {
      const data = await fetchDigitalDownload(product.id);
      if (data && data.url) window.open(data.url, "_blank", "noopener,noreferrer");
      else toast({ title: (data && data.error) || "We couldn't open your download", variant: "destructive" });
    } catch {
      toast({
        title: "We couldn't open your download",
        description: "Please try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const base = "inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors";

  // While ownership is still unknown the card shows the record's own price (or
  // nothing). A "Checking…" placeholder is never left on screen as the final state.
  if (state === "checking") {
    if (!price) return null;
    return <span className={`${base} bg-muted text-muted-foreground ${className}`}>{price}</span>;
  }

  if (state === "owned") {
    return (
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className={`${base} bg-accent text-accent-foreground hover:bg-accent/90 disabled:opacity-60 ${className}`}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Download
      </button>
    );
  }

  // A store build never shows a price or an outward checkout: whoever already
  // owns the product keeps Download, everyone else is pointed at membership.
  if (storeBuild && state !== "owned") {
    return <StoreBuildPriceNote className={className} />;
  }

  if (state === "pending") {
    return (
      <span className={`${base} bg-muted text-muted-foreground ${className}`}>
        <Loader2 className="w-4 h-4 animate-spin" /> Confirming payment…
      </span>
    );
  }

  if (status === "build_pending") {
    return (
      <span className={`${base} bg-muted text-muted-foreground cursor-not-allowed ${className}`}>
        <Wrench className="w-4 h-4" /> Product build pending
      </span>
    );
  }

  if (status !== "on_sale" && !external) {
    return (
      <span className={`${base} bg-muted text-muted-foreground cursor-not-allowed ${className}`}>
        Coming soon
      </span>
    );
  }

  if (external) {
    return (
      <a
        href={external}
        target="_blank"
        rel="noopener"
        data-testid="buy-button"
        className={`${base} bg-primary text-primary-foreground hover:bg-primary/90 ${className}`}
      >
        Buy {price} <ArrowRight className="w-4 h-4" />
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={buy}
      data-testid="buy-button"
      className={`${base} bg-primary text-primary-foreground hover:bg-primary/90 ${className}`}
    >
      <ArrowRight className="w-4 h-4" /> Buy {price}
    </button>
  );
}