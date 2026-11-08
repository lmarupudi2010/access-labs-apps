import React, { useState } from "react";
import { Mail, Send, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { hasText } from "@/lib/homeUtils";
import LegalLinks from "@/components/legal/LegalLinks";

// Footer newsletter signup. Submissions go through the submitNewsletter
// backend function, which re-validates the address, requires the consent tick,
// checks the honeypot and rate limits per IP — the entity itself no longer
// accepts client writes.
export default function NewsletterSignup({ variant = "dark", showHeading = true }) {
  const { toast } = useToast();
  const light = variant === "light";
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(trimmed)) {
      toast({ title: "Please enter a valid email address", variant: "destructive" });
      return;
    }
    if (!consent) {
      toast({ title: "Please tick the consent box", description: "We only email people who ask us to.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await base44.functions.invoke("submitNewsletter", {
        email: trimmed,
        consent: true,
        website,
      });
      const data = res.data || {};
      if (data.error === "rate_limited") {
        toast({ title: "Too many signups from here just now", description: "Please try again later.", variant: "destructive" });
        return;
      }
      if (data.error) {
        toast({ title: "Something went wrong", description: "Please try again in a moment.", variant: "destructive" });
        return;
      }
      try { base44.analytics.track({ eventName: "newsletter_signup" }); } catch {}
      setDone(true);
      setEmail("");
      toast({
        title: data.alreadySubscribed ? "You're already on the list" : "You're subscribed!",
        description: "We'll let you know when new books, apps, and printables arrive.",
      });
    } catch {
      toast({ title: "Something went wrong", description: "Please try again in a moment.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-6">
      {showHeading && (
        <>
          <div className={`flex items-center gap-2 font-semibold ${light ? "text-foreground" : "text-background/90"}`}>
            <Mail className="w-4 h-4" />
            <span>Family Newsletter</span>
          </div>
          <p className={`mt-1.5 text-sm max-w-sm ${light ? "text-muted-foreground" : "text-background/60"}`}>
            Get the free printable of the week, plus new books and apps. Email address only — never
            anything about your child.
          </p>
        </>
      )}

      {done ? (
        <p className={`mt-3 inline-flex items-center gap-2 text-sm font-semibold ${light ? "text-foreground" : "text-background/90"}`}>
          <Check className="w-4 h-4" /> You're on the list. Thank you!
        </p>
      ) : (
        <form onSubmit={submit} className="mt-3 max-w-sm space-y-3">
          <div className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@family.com"
              aria-label="Email address"
              className={`flex-1 min-w-0 px-4 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-primary ${
                light
                  ? "bg-card text-foreground placeholder:text-muted-foreground border-border"
                  : "bg-background/10 text-background placeholder:text-background/40 border-background/15"
              }`}
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" /> <span className="hidden sm:inline">Subscribe</span>
            </button>
          </div>
          <label className={`flex items-start gap-2.5 text-xs ${light ? "text-muted-foreground" : "text-background/70"}`}>
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className={`mt-0.5 w-4 h-4 rounded accent-coral ${light ? "border-border" : "border-background/30"}`}
            />
            <span>Yes, email me the free weekly printable. I can unsubscribe any time.</span>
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
          <LegalLinks className="mt-3" tone={light ? "light" : "dark"} />
        </form>
      )}
    </div>
  );
}