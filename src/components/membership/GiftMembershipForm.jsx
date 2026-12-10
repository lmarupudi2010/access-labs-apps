import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { checkoutErrorMessage, startCheckout } from "@/lib/checkout";

const MAX_MESSAGE = 300;
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

// The three terms a plan can be gifted for, with the field the plan record keeps
// that term's own price in. A term the record does not price is never offered,
// so a gift can only be bought at a price that really exists.
const TERMS = [
  { key: "monthly", label: "One month", priceField: "monthly" },
  { key: "six_month", label: "Six months", priceField: "sixMonth" },
  { key: "yearly", label: "One year", priceField: "yearly" },
];

const SELECT =
  "min-h-[44px] w-full rounded-xl border border-input bg-card px-3 text-sm font-semibold text-foreground";

export default function GiftMembershipForm({ plans = [] }) {
  const { user } = useAuth();
  const [planId, setPlanId] = useState(plans[0]?.id || "");
  const [termKey, setTermKey] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const plan = plans.find((p) => p.id === planId) || plans[0] || null;
  const terms = plan ? TERMS.filter((t) => plan[t.priceField]) : [];
  const term = terms.find((t) => t.key === termKey) || terms[0] || null;
  const price = plan && term ? plan[term.priceField] : null;

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!user) {
      base44.auth.redirectToLogin(window.location.href);
      return;
    }
    if (!plan || !term || !price) {
      setError("Choose a plan and a term that has a price.");
      return;
    }
    const email = recipientEmail.trim();
    if (!EMAIL.test(email)) {
      setError("Please enter a valid email address for the person receiving the gift.");
      return;
    }
    if (message.length > MAX_MESSAGE) {
      setError(`Keep the message to ${MAX_MESSAGE} characters or fewer.`);
      return;
    }
    setBusy(true);
    try {
      // The server reads the price from the plan record for this exact term and
      // refuses the checkout when that term has none. The browser names the gift,
      // never the amount.
      const redirectUrl = await startCheckout({
        giftPlanId: plan.id,
        giftTerm: term.key,
        currency: price.currency,
        recipientEmail: email,
        giftMessage: message.trim(),
      });
      if (!redirectUrl) {
        setError("We couldn't start the checkout. Please try again.");
        setBusy(false);
        return;
      }
      window.location.assign(redirectUrl);
    } catch (err) {
      setError(checkoutErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="gift-plan">Plan</Label>
          <select
            id="gift-plan"
            value={plan?.id || ""}
            onChange={(e) => {
              setPlanId(e.target.value);
              setTermKey("");
            }}
            className={SELECT}
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gift-term">Term</Label>
          <select
            id="gift-term"
            value={term?.key || ""}
            onChange={(e) => setTermKey(e.target.value)}
            className={SELECT}
          >
            {terms.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label} — {plan[t.priceField].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="gift-recipient">Their email</Label>
        <Input
          id="gift-recipient"
          type="email"
          value={recipientEmail}
          onChange={(e) => setRecipientEmail(e.target.value)}
          placeholder="them@example.com"
          className="min-h-[44px]"
        />
        <p className="text-xs text-muted-foreground">
          The membership goes to the account that uses this address.
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="gift-note">Message (optional)</Label>
          <span className="text-xs text-muted-foreground">
            {message.length}/{MAX_MESSAGE}
          </span>
        </div>
        <Textarea
          id="gift-note"
          value={message}
          maxLength={MAX_MESSAGE}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          placeholder="A line to go with the gift…"
        />
      </div>

      {price && (
        <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-foreground">
          <span className="font-bold">
            {price.label}
            {price.cadence}
          </span>{" "}
          for {term.label.toLowerCase()} of {plan.name}, charged once.
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !price}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-coral px-5 py-3 font-semibold text-coral-foreground hover:bg-coral/90 disabled:opacity-60"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {busy ? "Opening secure checkout…" : price ? `Continue to payment — ${price.label}` : "Choose a priced term"}
      </button>
      <p className="text-xs text-muted-foreground">
        The membership is added to their account only after the payment is confirmed.
      </p>
    </form>
  );
}