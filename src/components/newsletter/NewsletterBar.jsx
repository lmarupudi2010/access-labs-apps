import React, { useState } from "react";
import { Mail, Check, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

// A quiet signup bar for the foot of a page: one email address, one button, and
// nothing else asked. New titles and printables are what a family is signing up
// for. Submissions go through the submitNewsletter function, which re-validates
// the address, checks the honeypot, rate limits per IP and sends the double
// opt-in confirmation; the subscriber entity itself accepts no client writes.
export default function NewsletterBar({ source = "home", className = "" }) {
  const [email, setEmail] = useState("");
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
        source,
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
      try { base44.analytics.track({ eventName: "newsletter_signup", properties: { source } }); } catch {}
      setDone(true);
      setEmail("");
    } catch {
      setError("Something went wrong. Please try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`rounded-2xl border border-border bg-secondary/60 p-6 md:p-8 ${className}`}>
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-md">
          <div className="flex items-center gap-2 font-heading text-xl font-bold text-foreground">
            <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
            New books and printables, in your inbox
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            A short note when we add a new title or a free printable. No more than that.
          </p>
        </div>

        {done ? (
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <Check className="h-4 w-4 text-primary" aria-hidden="true" />
            Check your inbox to confirm, then the updates arrive.
          </p>
        ) : (
          <form onSubmit={submit} className="w-full md:max-w-md">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@family.com"
                aria-label="Email address"
                className="min-h-[44px] flex-1 min-w-0 rounded-xl border border-border bg-card px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-coral px-5 py-2.5 font-semibold text-coral-foreground transition-colors hover:bg-coral/90 disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Subscribe
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Every email carries an unsubscribe link.
            </p>
            {error && (
              <p role="alert" className="mt-2 text-sm font-semibold text-destructive">
                {error}
              </p>
            )}
            {/* Hidden from people; bots fill it in and the server drops it. */}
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
          </form>
        )}
      </div>
    </div>
  );
}