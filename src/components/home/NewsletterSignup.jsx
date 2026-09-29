import React, { useState } from "react";
import { Mail, Send } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

export default function NewsletterSignup() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast({ title: "Please enter a valid email address", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      // Validation, honeypot and per-IP rate limiting all happen server-side.
      const res = await base44.functions.invoke("submitSubscriber", {
        email: trimmed,
        consent: true,
        website,
      });
      const data = res?.data || {};
      if (data.error) {
        toast({ title: data.error, variant: "destructive" });
        return;
      }
      try { base44.analytics.track({ eventName: "newsletter_signup" }); } catch {}
      toast(
        data.alreadySubscribed
          ? { title: "You're already subscribed", description: "Thanks for being part of the family!" }
          : {
              title: "You're subscribed!",
              description: "We'll let you know when new books, apps, and printables arrive.",
            }
      );
      setEmail("");
    } catch (err) {
      const msg =
        (err && err.response && err.response.data && err.response.data.error) ||
        "Please try again in a moment.";
      toast({ title: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-6">
      <div className="flex items-center gap-2 text-background/90 font-semibold">
        <Mail className="w-4 h-4" />
        <span>Family Newsletter</span>
      </div>
      <p className="mt-1.5 text-sm text-background/60 max-w-sm">
        Get notified when we publish new books, apps, and free printables. No ads — and we store nothing but
        your email.
      </p>
      <form onSubmit={submit} className="mt-3 flex gap-2 max-w-sm">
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
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@family.com"
          aria-label="Email address"
          className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-background/10 text-background placeholder:text-background/40 border border-background/15 focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
        >
          <Send className="w-4 h-4" /> <span className="hidden sm:inline">Subscribe</span>
        </button>
      </form>
    </div>
  );
}