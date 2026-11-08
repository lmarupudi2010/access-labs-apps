import React, { useState } from "react";
import { Bell, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import LegalLinks from "@/components/legal/LegalLinks";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Waitlist capture for a plan that isn't open yet. One click reveals a small
// email field; a valid address writes one WaitlistSignup row for this plan tier
// and the card confirms in place. Nothing about how many people joined is ever
// shown, and the address is only ever used to send that one notice.
export default function WaitlistForm({ planTier, source = "shop_pricing" }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot

  const submit = async (event) => {
    event.preventDefault();
    const clean = email.trim();
    if (!EMAIL_RE.test(clean)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      // Saved by the submitWaitlistSignup function, which re-checks the address
      // on the server and caps repeat sign-ups per visitor — the entity itself
      // no longer accepts writes straight from the browser.
      const res = await base44.functions.invoke("submitWaitlistSignup", {
        email: clean,
        planTier,
        source,
        website,
      });
      const data = res.data || {};
      if (data.error === "rate_limited") {
        setError("Too many sign-ups from here just now. Please try again later.");
        return;
      }
      if (data.error) {
        setError("We couldn't save that just now. Please try again.");
        return;
      }
      setDone(true);
    } catch (e) {
      setError("We couldn't save that just now. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <p className="mt-3 text-sm font-semibold text-primary">
        You're on the list — we'll email you when it opens.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl border border-border bg-card text-foreground font-semibold hover:border-primary/40 transition-colors"
      >
        <Bell className="w-4 h-4" /> Notify me when it opens
      </button>
    );
  }

  return (
    // noValidate: the inline message below is the one the visitor sees, never the
    // browser's own popup.
    <form onSubmit={submit} noValidate className="mt-3 space-y-2 text-left">
      <label className="block text-sm font-semibold text-foreground" htmlFor={`waitlist-${planTier}`}>
        Email me when it opens
      </label>
      <Input
        id={`waitlist-${planTier}`}
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        autoComplete="email"
      />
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
      {error && <p className="text-xs font-semibold text-destructive">{error}</p>}
      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {saving && <Loader2 className="w-4 h-4 animate-spin" />}
        {saving ? "Adding you..." : "Add me to the list"}
      </button>
      <LegalLinks className="mt-2" />
    </form>
  );
}