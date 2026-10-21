import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Download, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { useMyPurchases } from "@/hooks/useMyPurchases";
import { fetchDigitalDownload, startDigitalCheckout } from "@/lib/digitalCheckout";

// The buy (or download) button on a paid digital product.
//  · Signed out → sign-in first: the file is delivered to a signed-in buyer's account.
//  · Paid → Download, a short-lived link minted server-side.
//  · A payment still being confirmed → "Confirming payment…" while we watch for it, so a buyer
//    who has just paid is never offered the Buy button again.
// The price is never sent from here: the server reads it from the product record.
export default function DigitalBuyButton({ product, className = "" }) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const { rows, owned, pending, refresh } = useMyPurchases();
  const [busy, setBusy] = useState(false);
  const watching = useRef(false);

  const state =
    rows === null ? "checking" : owned(product.id) ? "owned" : pending(product.id) ? "pending" : "buy";
  const external = String(product.buy_url || "").trim();
  // Name exactly the figure the catalogue shows and the server charges: the product's
  // price_usd (then the older price field), so the button can never quote another price.
  const usdPrice = Number(product.price_usd);
  const legacyPrice = Number(product.price);
  const price =
    (Number.isFinite(usdPrice) && usdPrice > 0 ? `$${usdPrice.toFixed(2)}` : "") ||
    (Number.isFinite(legacyPrice) && legacyPrice > 0 ? `$${legacyPrice.toFixed(2)}` : "") ||
    "Buy";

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

  const buy = async () => {
    if (!isAuthenticated) {
      base44.auth.redirectToLogin(window.location.pathname);
      return;
    }
    setBusy(true);
    try {
      const url = await startDigitalCheckout(product.id);
      if (url) window.location.href = url;
      else
        toast({
          title: "Couldn't start checkout",
          description: "Please try again in a moment.",
          variant: "destructive",
        });
    } catch (e) {
      toast({
        title: (e && e.response && e.response.data && e.response.data.error) || "Checkout failed",
        description: "Please try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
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

  if (state === "checking") {
    return (
      <span className={`${base} bg-muted text-muted-foreground ${className}`}>
        <Loader2 className="w-4 h-4 animate-spin" /> Checking…
      </span>
    );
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

  if (state === "pending") {
    return (
      <span className={`${base} bg-muted text-muted-foreground ${className}`}>
        <Loader2 className="w-4 h-4 animate-spin" /> Confirming payment…
      </span>
    );
  }

  if (external) {
    return (
      <a
        href={external}
        target="_blank"
        rel="noopener"
        data-gumroad-overlay-checkout="true"
        data-testid="buy-button"
        className={`${base} gumroad-button bg-primary text-primary-foreground hover:bg-primary/90 ${className}`}
      >
        Buy on Gumroad <ArrowRight className="w-4 h-4" />
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={buy}
      disabled={busy}
      className={`${base} bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60 ${className}`}
    >
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />} Buy {price}
    </button>
  );
}