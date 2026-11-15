import React, { useState } from "react";
import { Check, Download, Send, Star } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import LegalLinks from "@/components/legal/LegalLinks";

// "Free printable: Theo's Practice Stars chart" email builder on the Shop page.
// Saves to NewsletterSubscriber via the submitNewsletter function (consent=true).
// The download is the real Practice Stars chart PDF — a public file that works
// for signed-out visitors too. No invented links.
const FREE_CHART_URL =
  "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/3ff1331d5_theo-practice-stars-free-chart.pdf";

export default function FreeChartSignup() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast({ title: "Please enter a valid email address", variant: "destructive" });
      return;
    }
    if (!consent) {
      toast({ title: "Please tick the box so we know you'd like the chart", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await base44.functions.invoke("submitNewsletter", {
        email: trimmed,
        consent: true,
      });
      const data = res.data || {};
      if (data.error === "rate_limited") {
        toast({ title: "Too many signups just now", description: "Please try again a little later.", variant: "destructive" });
        return;
      }
      if (data.error) {
        toast({ title: "Something went wrong", description: "Please try again in a moment.", variant: "destructive" });
        return;
      }
      try { base44.analytics.track({ eventName: "free_chart_signup" }); } catch {}
      setDone(true);
      toast({ title: "You're on the list!", description: "Your Practice Stars chart is on its way." });
    } catch {
      toast({ title: "Something went wrong", description: "Please try again in a moment.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="container-pad mx-auto max-w-pad pb-20">
      <div className="rounded-3xl border border-border bg-card soft-shadow overflow-hidden grid lg:grid-cols-2">
        <div className="p-8 md:p-10">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/15 text-accent-foreground text-xs font-bold">
            <Star className="w-3.5 h-3.5" /> Free printable
          </span>
          <h2 className="mt-4 text-2xl md:text-3xl font-extrabold text-foreground text-balance">
            Theo&rsquo;s Practice Stars chart
          </h2>
          <p className="mt-3 text-muted-foreground max-w-xl">
            A gentle, printable reward chart to help little ones build a new habit one star at a time.
            Pop it on the fridge and celebrate every try.
          </p>

          {done ? (
            <div className="mt-6 rounded-2xl bg-primary/8 border border-primary/20 p-5">
              <p className="inline-flex items-center gap-2 font-semibold text-primary">
                <Check className="w-5 h-5" /> You&rsquo;re on the list
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                We&rsquo;ll email your Practice Stars chart shortly. You can unsubscribe at any time.
              </p>
              <a
                href={FREE_CHART_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                <Download className="w-4 h-4" /> Download the free chart (PDF)
              </a>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-3 max-w-md">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@family.com"
                aria-label="Email address"
                className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <label className="flex items-start gap-2.5 text-sm text-foreground/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded accent-[hsl(var(--primary))]"
                />
                <span>
                  Yes, email me the free Practice Stars chart. We don't sell personal data or show
                  ads in our stories. Children do not create accounts; parents manage all purchases.
                  We count page views only if you accept the cookie banner.
                </span>
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" /> {submitting ? "Sending…" : "Send it to me"}
              </button>
              <LegalLinks className="mt-1" />
            </form>
          )}
        </div>

        <div className="relative min-h-[240px] bg-gradient-to-br from-accent/20 via-primary/10 to-accent/10 flex items-center justify-center">
          <Star className="w-20 h-20 text-primary/40" strokeWidth={1.5} />
        </div>
      </div>
    </section>
  );
}