import React, { useState } from "react";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import { Link } from "react-router-dom";
import { Mail, Check, BookOpen, Download, Eye } from "lucide-react";
import { base44 } from "@/api/base44Client";
import LegalLinks from "@/components/legal/LegalLinks";
import StarterList from "@/components/newsletter/StarterList";
import LoadError from "@/components/shared/LoadError";
import useAgeStarters from "@/hooks/useAgeStarters";
import useBookplate from "@/hooks/useBookplate";
import { AGE_BANDS, BAND_LABELS } from "@/lib/ageStarters";

// The one sign-up for the free starters: an email address and an optional age
// band, nothing else — never a child's name. Every placement (home, shop, blog,
// end of a free read-along, checkout) renders this component, so the ask, the
// tags and the freebie are identical.
export default function AgeBandSignup({ source = "home", variant = "section" }) {
  const { starters, extra, error: startersError, retry: retryStarters } = useAgeStarters();
  const bookplate = useBookplate();
  const [email, setEmail] = useState("");
  const [band, setBand] = useState("");
  const [news, setNews] = useState(true);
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
        newsletter: news,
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
      try {
        base44.analytics.track({
          eventName: "starter_signup",
          properties: { band: band || "none", source },
        });
      } catch {}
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
        A free starter pack for your child&rsquo;s age band
      </h2>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Pick an age band and take its starter: a free read-along and a free printable pack sample for
        ages 3&ndash;8, and one free printable pack sample for ages 9&ndash;12. Email address only &mdash;
        we never ask for a child&rsquo;s name.
      </p>

      {/* Never an empty pack: a failed read says so and can be retried. */}
      {startersError ? (
        <LoadError className="mt-4" noun="starter pack" onRetry={retryStarters} />
      ) : (
        <StarterList starters={starters} extra={extra} />
      )}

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
          {result.starter?.label && (
            <p className="mt-3 text-sm font-semibold text-foreground">{result.starter.label}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {result.starter?.readAlong && (
              <Link
                to={result.starter.readAlong.path}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <BookOpen className="h-4 w-4" /> Open {result.starter.readAlong.title}
              </Link>
            )}
            {result.starter?.printable &&
              (result.starter.printable.url ? (
                <a
                  href={result.starter.printable.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-coral px-5 py-3 font-semibold text-coral-foreground hover:bg-coral/90"
                >
                  <Download className="h-4 w-4" /> Open the printable pack sample
                </a>
              ) : (
                <Link
                  to={result.starter.printable.path}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-coral px-5 py-3 font-semibold text-coral-foreground hover:bg-coral/90"
                >
                  <Download className="h-4 w-4" /> Open the printable pack sample
                </Link>
              ))}
            {result.starter?.preview && (
              <Link
                to={result.starter.preview.path}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Eye className="h-4 w-4" /> Read the first pages free
              </Link>
            )}
          </div>
          {extra &&
            (extra.url ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Included with every band:{" "}
                <a
                  href={extra.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  {extra.title}
                </a>
              </p>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                Included with every band:{" "}
                <Link
                  to={extra.path}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  {extra.title}
                </Link>
              </p>
            ))}
          {bookplate?.id && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <ProtectedDownloadButton
                kind="printable"
                id={bookplate.id}
                title={bookplate.title}
                label="Open the bookplate sample"
                icon={<Download className="h-4 w-4" />}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-5 py-3 font-semibold text-foreground hover:border-primary/40 disabled:opacity-60"
              />
            </div>
          )}
          {!result.band && (
            <p className="mt-3 text-sm text-muted-foreground">
              Tell us an age band next time and we&rsquo;ll send that band&rsquo;s starter pack to
              your inbox.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-5 space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@family.com"
            aria-label="Email address"
            required
            className="min-h-[44px] w-full rounded-xl border border-border bg-card px-4 py-3 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
          <div role="group" aria-label="Age band (optional)" className="grid gap-2 sm:grid-cols-3">
            {AGE_BANDS.map((value) => {
              const chosen = band === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => setBand(chosen ? "" : value)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                    chosen
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/40"
                  }`}
                >
                  {BAND_LABELS[value]}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">Age band is optional.</p>
          {/* The one signup: the starter and the new-book emails are the same
              list, so this is the only box to tick. */}
          <label className="flex items-start gap-2.5 text-sm text-foreground">
            <input
              type="checkbox"
              checked={news}
              onChange={(e) => setNews(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
            />
            <span>Send me new books and printables</span>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-coral px-5 py-3 font-semibold text-coral-foreground transition-colors hover:bg-coral/90 disabled:opacity-60 sm:w-auto"
          >
            {busy ? "Sending…" : "Send my free starter"}
          </button>
          <p className="text-xs text-muted-foreground">
            By asking for the starter you agree to receive our emails, with an unsubscribe link in
            every one.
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
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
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