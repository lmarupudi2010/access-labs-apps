import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Download, FileText, Mail, Send } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";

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
  const [fileUrl, setFileUrl] = useState("");
  const [website, setWebsite] = useState("");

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
      // Server-side validation + the access grant for the gated PDF.
      const res = await base44.functions.invoke("submitSubscriber", {
        email: trimmed,
        firstName: firstName.trim(),
        role,
        childAgeRange: ageRange,
        consent: true,
        claimWeekly: true,
        website,
      });
      const data = res?.data || {};
      if (data.error) {
        toast({ title: data.error, variant: "destructive" });
        return;
      }
      try {
        base44.analytics.track({ eventName: "weekly_printable_signup" });
      } catch {}
      setFileUrl(data.weekly?.fileUrl || "");
      setDone(true);
      toast({
        title: data.alreadySubscribed ? "You're already on the list" : "You're on the list!",
        description: "This week's free printable is ready to download.",
      });
    } catch (err) {
      toast({
        title:
          (err && err.response && err.response.data && err.response.data.error) ||
          "Please try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const image = item ? item.preview_image || item.imageUrl : "";
  const file = fileUrl || (item ? String(item.pdf_file || item.downloadUrl || "").trim() : "");

  return (
    <section className="container-pad mx-auto max-w-pad py-16">
      <div className="rounded-3xl border border-border bg-card soft-shadow overflow-hidden grid lg:grid-cols-2">
        <div className="p-8 md:p-10">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/15 text-accent-foreground text-xs font-bold">
            <Mail className="w-3.5 h-3.5" /> This week&rsquo;s free printable
          </span>
          <h2 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground text-balance">
            {item && hasText(item.title) ? item.title : "A fresh free printable every week"}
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
                The PDF is ready below, and we&rsquo;ll email next week&rsquo;s sheet too. You can unsubscribe at any time.
              </p>
              {hasText(file) && (
                <a
                  href={file}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                >
                  <Download className="w-4 h-4" /> Download it now
                </a>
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
                <span>Yes, email me the free weekly printable. No ads, and we never collect child data.</span>
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" /> {submitting ? "Sending…" : "Send me this week's printable"}
              </button>
            </form>
          )}
        </div>

        <div className="relative min-h-[260px] bg-muted">
          {hasText(image) ? (
            <Image src={image} alt={item?.title || "Free printable"} className="w-full h-full object-cover" fittingType="fill" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-primary bg-gradient-to-br from-accent/20 via-primary/10 to-accent/10">
              <FileText className="w-14 h-14" strokeWidth={1.5} />
            </div>
          )}
          {item && (
            <Link
              to={`/Catalog/Printables/${item.id}`}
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