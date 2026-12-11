import React, { useEffect, useState } from "react";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import { Link } from "react-router-dom";
import { Check, Download, FileText, Mail, Send } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import { hasText } from "@/lib/homeUtils";
import LegalLinks from "@/components/legal/LegalLinks";

const AGE_OPTIONS = ["3-4", "5-6", "7-8", "9-10"];

// "This week's free printable" — the email-list builder. The printable flagged
// is_weekly_free is shown here; subscribers get it by email. Only the email,
// optional first name/role/age band and consent are stored — never child data.
export default function WeeklyFreePrintable() {
  const { toast } = useToast();
  const [item, setItem] = useState(null);
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [role, setRole] = useState("");
  const [ageRange, setAgeRange] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows = await base44.entities.Printable.filter(
        { is_weekly_free: true, isPublished: true },
        "-updated_date",
        1
      ).catch(() => []);
      if (!cancelled) setItem(rows && rows[0] ? rows[0] : null);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast({ title: "Please enter a valid email address", variant: "destructive" });
      return;
    }
    if (!consent) {
      toast({ title: "Please tick the box so we know you'd like the printable", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await base44.functions.invoke("submitNewsletter", {
        email: trimmed,
        consent: true,
        first_name: firstName.trim() || undefined,
        role: role || undefined,
      });
      const data = res.data || {};
      if (data.error === "rate_limited") {
        toast({
          title: "Too many signups just now",
          description: "Please try again a little later.",
          variant: "destructive",
        });
        return;
      }
      if (data.error) {
        toast({
          title: "Something went wrong",
          description: "Please try again in a moment.",
          variant: "destructive",
        });
        return;
      }
      try {
        base44.analytics.track({ eventName: "weekly_printable_signup" });
      } catch {}
      setDone(true);
      if (data.alreadySubscribed) {
        toast({ title: "You're already on the list", description: "Thanks for reading with us!" });
      } else {
        toast({
          title: "You're on the list!",
          description: "This week's free sample is on its way to your inbox.",
        });
      }
    } catch {
      toast({
        title: "Something went wrong",
        description: "Please try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const image = item ? resolveImage(item) : null;

  return (
    <section className="container-pad mx-auto max-w-pad py-16">
      <div className="rounded-3xl border border-border bg-card soft-shadow overflow-hidden grid lg:grid-cols-2">
        <div className="p-8 md:p-10">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/15 text-accent-foreground text-xs font-bold">
            <Mail className="w-3.5 h-3.5" /> This week&rsquo;s free sample
          </span>
          <h2 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground text-balance">
            {item && hasText(item.title) ? item.title : "A fresh free printable sample every week"}
          </h2>
          <p className="mt-3 text-muted-foreground max-w-xl">
            {item && hasText(item.description)
              ? item.description
              : "Colouring, vocabulary and activity sheets to print at home or in class. Join the list and we'll send each week's sheet straight to you."}
          </p>

          {done ? (
            <div className="mt-6 rounded-2xl bg-primary/8 border border-primary/20 p-5">
              <p className="inline-flex items-center gap-2 font-semibold text-primary">
                <Check className="w-5 h-5" /> You&rsquo;re on the list
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                We&rsquo;ll email this week&rsquo;s printable shortly. You can unsubscribe at any time.
              </p>
              {item?.id && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <ProtectedDownloadButton
                    kind="printable"
                    id={item.id}
                    title={item.title}
                    label="Open the sample"
                    icon={<Download className="w-4 h-4" />}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
                  />
                </div>
              )}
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
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name (optional)"
                  aria-label="First name"
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <select
                  value={ageRange}
                  onChange={(e) => setAgeRange(e.target.value)}
                  aria-label="Child age range"
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Age range (optional)</option>
                  {AGE_OPTIONS.map((a) => (
                    <option key={a} value={a}>
                      Ages {a}
                    </option>
                  ))}
                </select>
              </div>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                aria-label="I am a"
                className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">I am a… (optional)</option>
                <option value="parent">Parent</option>
                <option value="teacher">Teacher</option>
                <option value="other">Other</option>
              </select>
              <label className="flex items-start gap-2.5 text-sm text-foreground/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded accent-[hsl(var(--primary))]"
                />
                <span>
                  Yes, email me the free weekly printable sample. We don't sell personal data or show ads in our stories.
                  Children do not create accounts; parents manage all purchases. We count page views
                  only if you accept the cookie banner.
                </span>
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" /> {submitting ? "Sending…" : "Send me this week's printable"}
              </button>
              <LegalLinks className="mt-1" />
            </form>
          )}
        </div>

        <div className="relative min-h-[260px] bg-muted">
          {hasText(image) ? (
            <Image src={image} alt={`${item?.title || "Free printable"} preview`} className="w-full h-full object-cover" fittingType="fill" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-accent/20 via-primary/10 to-accent/10 p-6 text-center text-primary">
              <FileText className="w-14 h-14" strokeWidth={1.5} />
              <span className="text-sm font-semibold text-foreground/60">
                {item?.title || "This week's printable"}
              </span>
            </div>
          )}
          {item && (
            <Link
              to={`/catalog/printables/${item.id}`}
              className="absolute bottom-4 right-4 px-4 py-2.5 rounded-xl bg-background/90 backdrop-blur text-sm font-semibold text-primary hover:bg-background transition-colors"
            >
              Printable details
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}