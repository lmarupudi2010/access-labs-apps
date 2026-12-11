import React, { useState } from "react";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import { Mail, Send, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import LegalLinks from "@/components/legal/LegalLinks";
import { AGE_BANDS, BAND_LABELS } from "@/lib/ageStarters";
import useBookplate from "@/hooks/useBookplate";

// Footer signup: an email address and an optional age band, nothing else — no
// name, nothing about a child. Submissions go through the submitNewsletter
// backend function, which re-validates the address, checks the honeypot and
// rate limits per IP; the entity itself does not accept client writes.
export default function NewsletterSignup({ variant = "dark", showHeading = true }) {
  const light = variant === "light";
  const bookplate = useBookplate();
  const [email, setEmail] = useState("");
  const [band, setBand] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await base44.functions.invoke("submitNewsletter", {
        email: trimmed,
        age_band: band,
        source: "footer",
        consent: true,
        website,
      });
      const data = res.data || {};
      if (data.error === "rate_limited") {
        setError("Too many signups from here just now — please try again later.");
        return;
      }
      if (data.error) {
        setError("Something went wrong. Please try again in a moment.");
        return;
      }
      try { base44.analytics.track({ eventName: "newsletter_signup" }); } catch {}
      setDone(true);
      setEmail("");
    } catch {
      setError("Something went wrong. Please try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  };

  const label = light ? "text-foreground" : "text-background/90";
  const muted = light ? "text-muted-foreground" : "text-background/60";

  return (
    <div className="mt-6">
      {showHeading && (
        <>
          <div className={`flex items-center gap-2 font-semibold ${label}`}>
            <Mail className="w-4 h-4" />
            <span>Free starter pack</span>
          </div>
          <p className={`mt-1.5 text-sm max-w-sm ${muted}`}>
            One free starter pack for your child&rsquo;s age band. This form asks for your email
            address and, if you choose one, an age band — nothing else about your child.
          </p>
        </>
      )}

      <p className={`mt-2 text-sm font-semibold ${light ? "text-primary" : "text-background"}`}>
        Get a free sample of our 'This book belongs to…' bookplate
      </p>

      {done ? (
        <div className="mt-3">
          <p className={`inline-flex items-center gap-2 text-sm font-semibold ${label}`}>
            <Check className="w-4 h-4" /> Check your inbox to confirm — then your starter arrives.
          </p>
          {bookplate?.id && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <ProtectedDownloadButton
                kind="printable"
                id={bookplate.id}
                title={bookplate.title}
                label="Open the bookplate sample"
                icon={null}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60 ${
                  light ? "border border-border bg-card text-foreground" : "bg-background text-foreground"
                }`}
              />
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-3 max-w-sm space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@family.com"
              aria-label="Email address"
              className={`min-h-[44px] flex-1 min-w-0 px-4 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-primary ${
                light
                  ? "bg-card text-foreground placeholder:text-muted-foreground border-border"
                  : "bg-background/10 text-background placeholder:text-background/40 border-background/15"
              }`}
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" /> <span className="hidden sm:inline">Subscribe</span>
            </button>
          </div>
          <select
            value={band}
            onChange={(e) => setBand(e.target.value)}
            aria-label="Age band (optional)"
            className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl border font-semibold focus:outline-none focus:ring-2 focus:ring-primary ${
              light
                ? "bg-card text-foreground border-border"
                : "bg-background/10 text-background border-background/15"
            }`}
          >
            <option value="">Age band (optional)</option>
            {AGE_BANDS.map((value) => (
              <option key={value} value={value}>
                {BAND_LABELS[value]}
              </option>
            ))}
          </select>
          <p className={`text-xs ${muted}`}>
            By subscribing you agree to receive our emails, with an unsubscribe link in every one.
          </p>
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
          <LegalLinks className="mt-3" tone={light ? "light" : "dark"} />
          {error && (
            <p role="alert" className={`text-sm font-semibold ${light ? "text-destructive" : "text-background"}`}>
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}