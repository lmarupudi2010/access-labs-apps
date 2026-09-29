import React, { useState } from "react";
import { Download, Loader2, Mail } from "lucide-react";
import { base44 } from "@/api/base44Client";

// The email signup that unlocks this week's free printable. The only gated
// download on the site. Everything is validated again on the server; the hidden
// "website" input is a honeypot no human will fill in.
export default function WeeklyUnlockForm({ printable, onUnlocked }) {
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fileUrl, setFileUrl] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!consent) {
      setError("Please tick the box so we know you would like the printable.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await base44.functions.invoke("submitSubscriber", {
        email: trimmed,
        firstName: firstName.trim(),
        consent: true,
        claimWeekly: true,
        website,
      });
      const data = res?.data || {};
      if (data.error) {
        setError(data.error);
        return;
      }
      const url = data.weekly?.fileUrl || "";
      setFileUrl(url);
      if (url && onUnlocked) onUnlocked(url);
      try {
        base44.analytics.track({ eventName: "weekly_printable_signup" });
      } catch {}
    } catch (err) {
      setError(
        (err && err.response && err.response.data && err.response.data.error) ||
          "Something went wrong. Please try again in a moment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (fileUrl) {
    return (
      <div className="mt-6 rounded-2xl bg-primary/10 border border-primary/20 p-5">
        <p className="font-bold text-primary">You&rsquo;re on the list</p>
        <p className="mt-1 text-sm text-foreground/80">
          Here is this week&rsquo;s printable — it&rsquo;s yours to download now. You can unsubscribe at any time.
        </p>
        <a
          href={fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-accent text-accent-foreground font-bold hover:bg-accent/90 transition-colors"
        >
          <Download className="w-4 h-4" /> Download this week&rsquo;s printable
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-3 max-w-md">
      <div className="flex items-start gap-2.5 rounded-2xl bg-accent/15 border border-accent/30 p-4">
        <Mail className="w-4 h-4 mt-0.5 text-accent-foreground shrink-0" />
        <p className="text-sm text-foreground/80">
          This one is for email subscribers. Join the list and the PDF opens straight away.
        </p>
      </div>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@family.com"
        aria-label="Email address"
        className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
      />
      <input
        type="text"
        value={firstName}
        onChange={(e) => setFirstName(e.target.value)}
        placeholder="First name (optional)"
        aria-label="First name"
        maxLength={60}
        className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
      />
      {/* Honeypot: hidden from people, irresistible to bots. */}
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
      <label className="flex items-start gap-2.5 text-sm text-foreground/80 cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 w-4 h-4 rounded accent-[hsl(var(--primary))]"
        />
        <span>Yes, email me the free weekly printable. No ads, and we never collect child data.</span>
      </label>
      {error && <p className="text-sm text-destructive font-medium">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-accent text-accent-foreground font-bold hover:bg-accent/90 disabled:opacity-60 transition-colors"
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        {submitting ? "Sending…" : "Send me this week's printable"}
      </button>
      <p className="text-xs text-muted-foreground">
        We store your email and, if you share it, your first name only. Nothing about your child.
      </p>
    </form>
  );
}