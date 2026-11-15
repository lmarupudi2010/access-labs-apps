import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import LegalLinks from "@/components/legal/LegalLinks";
import { AGE_BANDS } from "@/lib/ageBands";

// The site's own age bands, so the answer matches every other age question on
// the site. The question stays optional: "Prefer not to say" is the default.
const BAND_CHOICES = AGE_BANDS.filter((band) => ["3-5", "6-8", "9-12"].includes(band.id));

// "Join the waitlist" on an app page. Email plus an optional child age band,
// saved against this app through the submitAppWaitlist function (which re-checks
// the address and the band server-side). The thank-you is inline — the visitor
// stays put.
export default function AppWaitlistForm({ app }) {
  const [email, setEmail] = useState("");
  const [ageBand, setAgeBand] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [state, setState] = useState("idle"); // idle | saving | done | invalid | limited | error

  const submit = async (event) => {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setState("invalid");
      return;
    }
    setState("saving");
    try {
      const res = await base44.functions.invoke("submitAppWaitlist", {
        email: value,
        ageBand: ageBand || undefined,
        appId: app.id,
        source: "app_page",
        website,
      });
      const data = res.data || {};
      setState(data.error === "rate_limited" ? "limited" : data.error ? "error" : "done");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <div role="status" className="rounded-2xl border border-primary/25 bg-primary/5 p-5">
        <p className="font-bold text-foreground">You&rsquo;re on the list.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          We&rsquo;ll email you at {email} as soon as {app.name} is ready.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-display text-lg font-extrabold text-foreground">Join the waitlist</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Leave your email and we&rsquo;ll tell you when {app.name} opens. Nothing about your child is
        required.
      </p>

      <div className="mt-4 flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label htmlFor="app-waitlist-email" className="text-xs font-semibold text-muted-foreground">
            Email address
          </label>
          <input
            id="app-waitlist-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (state !== "saving") setState("idle");
            }}
            placeholder="you@email.com"
            className="mt-1 w-full px-4 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div className="sm:w-40">
          <label htmlFor="app-waitlist-age" className="text-xs font-semibold text-muted-foreground">
            Child&rsquo;s age band (optional)
          </label>
          <select
            id="app-waitlist-age"
            value={ageBand}
            onChange={(e) => setAgeBand(e.target.value)}
            className="mt-1 w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Prefer not to say</option>
            {BAND_CHOICES.map((band) => (
              <option key={band.id} value={band.id}>
                {band.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Hidden from people; bots fill it in and the server drops the submission. */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      <button
        type="submit"
        disabled={state === "saving"}
        className="mt-4 inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
      >
        {state === "saving" ? "Saving…" : "Join the waitlist"}
      </button>

      {state === "invalid" && <p className="mt-2 text-xs text-destructive">Please check that email address.</p>}
      {state === "limited" && (
        <p className="mt-2 text-xs text-destructive">
          Too many sign-ups from here just now — please try again later.
        </p>
      )}
      {state === "error" && (
        <p className="mt-2 text-xs text-destructive">
          That didn&rsquo;t save. Please try again in a moment.
        </p>
      )}
      <LegalLinks className="mt-3" />
    </form>
  );
}