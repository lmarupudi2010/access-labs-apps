import React, { useState } from "react";
import { BellRing, Check, Send } from "lucide-react";
import { base44 } from "@/api/base44Client";
import useCountryContext from "@/hooks/useCountryContext";
import LegalLinks from "@/components/legal/LegalLinks";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

// Opt-in for timely safety alerts and seasonal preparedness tips. The country
// picked in the panel above decides which season and which hazards apply, so it
// travels with the address — nothing about a child is ever asked for or stored.
export default function SafetyAlertsSignup() {
  const ctx = useCountryContext();
  const [email, setEmail] = useState("");
  const [alerts, setAlerts] = useState(true);
  const [tips, setTips] = useState(true);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const countryLabel = ctx.current?.label || "your country";

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!EMAIL_RE.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!alerts && !tips) {
      setError("Choose at least one thing to be emailed about.");
      return;
    }
    if (!consent) {
      setError("Please tick the consent box — we only email people who ask us to.");
      return;
    }
    setBusy(true);
    try {
      const res = await base44.functions.invoke("submitSafetyAlertSignup", {
        email: email.trim(),
        country_code: ctx.code,
        country_label: ctx.current?.label || "",
        hemisphere: ctx.hemisphere,
        region: ctx.region,
        wants_alerts: alerts,
        wants_seasonal_tips: tips,
        consent: true,
        website,
      });
      const data = res.data || {};
      if (data.error === "rate_limited") {
        setError("Too many signups from here just now. Please try again later.");
        return;
      }
      if (data.error) {
        setError("Something went wrong. Please try again in a moment.");
        return;
      }
      setDone(true);
    } catch {
      setError("Something went wrong. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-12">
      <div className="rounded-3xl border border-border bg-card p-6 md:p-8 soft-shadow">
        <div className="flex items-start gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-coral/15 text-coral shrink-0">
            <BellRing className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-coral">Opt in</p>
            <h2 className="mt-1 font-display text-xl md:text-2xl font-extrabold text-foreground">
              Timely alerts &amp; seasonal preparedness tips
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground max-w-2xl">
              We'll email you when something in {countryLabel} needs a grown-up's attention — a
              heatwave, a cold snap, a hazard in the news — and again at the start of each season
              with a short checklist. Emails follow the country you picked above, so they arrive in
              the right season.
            </p>
          </div>
        </div>

        {done ? (
          <p className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <Check className="w-4 h-4 text-primary" /> You're on the list — thank you. We'll email
            you as things come up.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-5 max-w-xl space-y-3.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@family.com"
                aria-label="Email address"
                className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" /> {busy ? "Saving…" : "Email me these"}
              </button>
            </div>

            <fieldset className="space-y-2">
              <legend className="sr-only">What to email me</legend>
              <label className="flex items-start gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={alerts}
                  onChange={(event) => setAlerts(event.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-coral"
                />
                <span>Timely safety alerts when something needs attention right now</span>
              </label>
              <label className="flex items-start gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={tips}
                  onChange={(event) => setTips(event.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-coral"
                />
                <span>Seasonal preparedness tips at the start of each season</span>
              </label>
            </fieldset>

            <label className="flex items-start gap-2.5 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 w-4 h-4 rounded accent-coral"
              />
              <span>
                Yes, email me these safety alerts and seasonal tips. Email address and country only —
                never anything about my child. I can unsubscribe any time.
              </span>
            </label>

            {/* Hidden from people; bots fill it in and the server drops the submission. */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />

            {error ? <p className="text-sm font-semibold text-destructive">{error}</p> : null}
            <LegalLinks className="mt-3" action="signing up" />
          </form>
        )}
      </div>
    </section>
  );
}