import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Check, BookOpen, Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import LegalLinks from "@/components/legal/LegalLinks";
import StarterList from "@/components/newsletter/StarterList";
import ToConfirm from "@/components/books/ToConfirm";
import useAgeStarters from "@/hooks/useAgeStarters";
import useBookplate from "@/hooks/useBookplate";
import { AGE_BANDS, BAND_LABELS } from "@/lib/ageStarters";

// The one sign-up for the free starters: email address and an optional age band,
// nothing else. Every placement (home, blog, end of a free read-along) renders
// this component, so the ask, the tags and the freebie are identical.
export default function AgeBandSignup({ source = "home", variant = "section" }) {
  const starters = useAgeStarters();
  const bookplate = useBookplate();
  const [email, setEmail] = useState("");
  const [band, setBand] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const res = await base44.functions.invoke("submitNewsletter", {
        email: trimmed,
        age_band: band,
        source,
        consent: true,
        website,
      });
      const data = res.data || {};
      if (data.error === "rate_limited") {
        setError("Too many signups from here just now — please try again later.");
        return;
      }
      if (data.error) {
        setError("That didn't go through. Please check your email address and try again.");
        return;
      }
      try { base44.analytics.track({ eventName: "starter_signup", properties: { band: band || "none", source } }); } catch {}
      setResult(data);
      setEmail("");
    } catch {
      setError("That didn't go through. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const card = (
    <div className="rounded-3xl border border-border bg-secondary/40 p-5 sm:p-8">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
        <Mail className="h-4 w-4" /> Free starter pack
      </div>
      <h2 className="mt-2 font-display text-2xl font-extrabold text-foreground text-balance sm:text-3xl">
        A free read-along and printable for your child&rsquo;s age
      </h2>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Pick an age band and we&rsquo;ll send one free read-along story and one free printable for it,
        plus the My Safe Adults worksheet. Email address only — we never ask for a child&rsquo;s name.
      </p>
      <p className="mt-2 font-semibold text-primary">
        Get our free 'This book belongs to…' bookplate
      </p>

      <StarterList
        starters={starters}
        adminNote={<ToConfirm>choose the free starter for this band</ToConfirm>}
      />

      {result ? (
        <div className="mt-5 rounded-2xl border border-primary/25 bg-card p-5">
          <p className="flex items-center gap-2 font-bold text-foreground">
            <Check className="h-5 w-5 text-primary" />
            {result.confirmationSent ? "Check your inbox to confirm" : "You're on the list"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {result.confirmationSent
              ? "Open the email from us and press the confirmation link — that starts your welcome series. Your starter is yours right now, too."
              : "Your starter is ready below. We couldn't send the confirmation email just now, so the welcome emails will start once it reaches you."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {result.starter?.readAlong && (
              <Link
                to={result.starter.readAlong.path}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <BookOpen className="h-4 w-4" /> Open {result.starter.readAlong.title}
              </Link>
            )}
            {result.starter?.printable?.url && (
              <a
                href={result.starter.printable.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-coral px-5 py-3 font-semibold text-coral-foreground hover:bg-coral/90"
              >
                <Download className="h-4 w-4" /> Download the printable
              </a>
            )}
          </div>
          {result.weeklyPrintable?.url && (
            <p className="mt-4 text-sm text-muted-foreground">
              Plus this week&rsquo;s free printable:{" "}
              <a
                href={result.weeklyPrintable.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary underline underline-offset-2"
              >
                {result.weeklyPrintable.title}
              </a>
            </p>
          )}
          {bookplate?.downloadUrl && (
            <p className="mt-4">
              <a
                href={bookplate.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-5 py-3 font-semibold text-foreground hover:border-primary/40"
              >
                <Download className="h-4 w-4" /> Download your free bookplate
              </a>
            </p>
          )}
          {!result.band && (
            <p className="mt-3 text-sm text-muted-foreground">
              Add an age band next time and we&rsquo;ll send the matching story and printable too.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-5 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@family.com"
              aria-label="Email address"
              className="min-h-[44px] flex-1 rounded-xl border border-border bg-card px-4 py-3 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
            <select
              value={band}
              onChange={(e) => setBand(e.target.value)}
              aria-label="Age band (optional)"
              className="min-h-[44px] rounded-xl border border-border bg-card px-4 py-3 font-semibold text-foreground outline-none focus:border-primary"
            >
              <option value="">Age band (optional)</option>
              {AGE_BANDS.map((value) => (
                <option key={value} value={value}>
                  {BAND_LABELS[value]}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-coral px-5 py-3 font-semibold text-coral-foreground transition-colors hover:bg-coral/90 disabled:opacity-60"
            >
              {busy ? "Sending…" : "Send my free starter"}
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            By asking for the starter you agree to receive our emails, with an unsubscribe link in every one.
          </p>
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
          <LegalLinks />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>
      )}
    </div>
  );

  if (variant === "bare") return card;
  return (
    <section className="bg-background">
      <div className="container-pad mx-auto max-w-pad py-14 md:py-16">{card}</div>
    </section>
  );
}