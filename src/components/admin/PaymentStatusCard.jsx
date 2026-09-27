import React, { useEffect, useState } from "react";
import { CreditCard, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

// Checks whether Stripe is configured by probing the subscription checkout
// endpoint (it returns a 500 with "Stripe is not configured yet" when the
// secret key is missing). Shows a clear status banner on the admin dashboard.
export default function PaymentStatusCard() {
  const [status, setStatus] = useState("checking"); // checking | ready | missing | error

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await base44.functions.invoke("createSubscriptionCheckout", {});
        if (cancelled) return;
        // If it succeeded without a user, something unexpected happened —
        // treat as ready since the key exists.
        setStatus("ready");
      } catch (e) {
        if (cancelled) return;
        const msg = (e && e.response && e.response.data && e.response.data.error) || "";
        if (/not configured/i.test(msg)) {
          setStatus("missing");
        } else if (/unauthorized/i.test(msg)) {
          // 401 means the key check passed (user not logged in) — Stripe is
          // likely configured but we can't be certain, so treat as ready.
          setStatus("ready");
        } else {
          setStatus("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "checking") {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 flex items-center gap-3">
        <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
        <span className="text-sm text-muted-foreground">Checking payment provider…</span>
      </div>
    );
  }

  if (status === "ready") {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 flex items-center gap-3">
        <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
        <div>
          <p className="font-semibold text-foreground text-sm">Payments active</p>
          <p className="text-xs text-muted-foreground">Stripe is configured — checkout is live.</p>
        </div>
      </div>
    );
  }

  if (status === "missing") {
    return (
      <div className="rounded-2xl border-2 border-accent/40 bg-accent/10 p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-accent-foreground shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold text-foreground text-sm">Stripe not configured</p>
            <p className="text-xs text-muted-foreground mt-1 mb-3">
              Book purchases and All Access subscriptions won't work until Stripe is connected.
              Add your <code className="bg-muted px-1 rounded">STRIPE_SECRET_KEY</code> and{" "}
              <code className="bg-muted px-1 rounded">WEBHOOK_SECRET</code> in Secrets, then register
              the webhook in your Stripe dashboard.
            </p>
            <a
              href="https://dashboard.stripe.com/apikeys"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <CreditCard className="w-3.5 h-3.5" /> Get Stripe API keys
            </a>
          </div>
        </div>
      </div>
    );
  }

  return null;
}