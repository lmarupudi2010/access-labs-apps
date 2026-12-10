import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Check, Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import LegalLinks from "@/components/legal/LegalLinks";

// Email gate for the one item that is not openly downloadable: the week's free
// printable. Consent is explicit, the address is validated server-side, and the
// PDF link is shown immediately on success. Never asks about the child.
// `unlockedNode` lets a caller show its own download after signup (the safety
// printables do); without it the original behaviour is unchanged.
// `heading`, `consentLabel` and `schoolEmail` let a caller ask in its own words —
// the classroom pack asks for a school address — while the signup is the same.
export default function WeeklyPrintableGate({ onUnlocked, unlockedNode, heading, schoolEmail = false, consentLabel }) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!consent) {
      setError("Please tick the box so we know you'd like the printable.");
      return;
    }
    setBusy(true);
    try {
      const res = await base44.functions.invoke("submitNewsletter", {
        email: email.trim(),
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
      setResult(data.weeklyPrintable || null);
      if (onUnlocked) onUnlocked(email.trim());
    } catch {
      setError("That didn't go through. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="rounded-2xl bg-card border border-coral/30 soft-shadow p-6">
        <div className="flex items-center gap-2 text-coral font-bold">
          <Check className="w-5 h-5" strokeWidth={2.5} /> You're on the list
        </div>
        <p className="mt-2 text-muted-foreground">
          {unlockedNode
            ? "Your printable is ready to download now."
            : result.title
              ? `"${result.title}" is ready to download now.`
              : "Your printable is ready to download now."}
        </p>
        {unlockedNode ??
          (result.url ? (
            <a
              href={result.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 transition-colors"
            >
              <Download className="w-4 h-4" /> Download the printable
            </a>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">We'll email it to you shortly.</p>
          ))}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl bg-card border border-border soft-shadow p-6">
      <div className="flex items-center gap-2 font-bold text-foreground">
        <Mail className="w-4 h-4 text-coral" /> {heading || "Get this week's printable by email"}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        We only collect your email address so we can send the free printable. We don't sell personal
        data or show ads in our stories, and this form asks for nothing about your child.
      </p>
      {schoolEmail && (
        <p className="mt-2 text-sm text-muted-foreground">
          Please use your school email address, so we know this pack is for a classroom.
        </p>
      )}
      <div className="mt-4 flex flex-col sm:flex-row gap-3">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={schoolEmail ? "you@yourschool.org" : "you@family.com"}
          aria-label="Email address"
          className="flex-1 min-w-0 px-4 py-3 rounded-xl border border-border bg-background focus:border-coral outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
        >
          {busy ? "Sending…" : "Send me the printable"}
        </button>
      </div>
      <label className="mt-4 flex items-start gap-2.5 text-sm text-muted-foreground">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 w-4 h-4 rounded border-border accent-coral"
        />
        <span>
          {consentLabel || "Yes, email me the free weekly printable. I can unsubscribe at any time."}
        </span>
      </label>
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
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      <LegalLinks className="mt-3" />
    </form>
  );
}