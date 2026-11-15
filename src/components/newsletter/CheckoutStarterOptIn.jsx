import React, { useState } from "react";
import { Mail, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { AGE_BANDS, BAND_LABELS } from "@/lib/ageStarters";
import LegalLinks from "@/components/legal/LegalLinks";

// The checkout opt-in: a checkbox that starts unticked, so nobody is added to
// the list without asking. The address is the one the buyer paid with.
export default function CheckoutStarterOptIn({ email }) {
  const [wanted, setWanted] = useState(false);
  const [band, setBand] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  if (!email) return null;

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await base44.functions.invoke("submitNewsletter", {
        email,
        age_band: band,
        source: "checkout",
        consent: true,
      });
      const data = res.data || {};
      if (data.error) {
        setError("That didn't go through — you can add your email at the end of any free story instead.");
        return;
      }
      setDone(true);
    } catch {
      setError("That didn't go through — you can add your email at the end of any free story instead.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-5 rounded-2xl border border-border bg-card p-4">
      {done ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Check className="h-4 w-4 text-primary" /> Starter on its way — confirm the email we just sent to start it.
        </p>
      ) : (
        <>
          <label className="flex items-start gap-2.5 text-sm text-foreground">
            <input
              type="checkbox"
              checked={wanted}
              onChange={(e) => setWanted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-coral"
            />
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-4 w-4 text-primary" /> Email me the free starter for my child&apos;s age band
            </span>
          </label>
          {wanted && (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <select
                value={band}
                onChange={(e) => setBand(e.target.value)}
                aria-label="Age band (optional)"
                className="min-h-[44px] flex-1 rounded-xl border border-border bg-background px-4 py-2.5 font-semibold text-foreground outline-none focus:border-primary"
              >
                <option value="">Age band (optional)</option>
                {AGE_BANDS.map((value) => (
                  <option key={value} value={value}>
                    {BAND_LABELS[value]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={send}
                disabled={busy}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-coral px-5 py-2.5 font-semibold text-coral-foreground hover:bg-coral/90 disabled:opacity-60"
              >
                {busy ? "Sending…" : "Send it"}
              </button>
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">We use the email on this order. Unsubscribe any time.</p>
          <LegalLinks action="joining the list" className="mt-1" />
          {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
        </>
      )}
    </div>
  );
}