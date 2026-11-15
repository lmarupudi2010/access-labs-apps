import React, { useState } from "react";
import { Mail, Phone, MapPin, Facebook, Instagram, Linkedin, Youtube, Send, Check } from "lucide-react";
import LegalLinks from "@/components/legal/LegalLinks";
import { base44 } from "@/api/base44Client";
import { hasText } from "@/lib/homeUtils";

function socials(setting) {
  return [
    { url: setting?.facebookUrl, Icon: Facebook, label: "Facebook" },
    { url: setting?.instagramUrl, Icon: Instagram, label: "Instagram" },
    { url: setting?.linkedinUrl, Icon: Linkedin, label: "LinkedIn" },
    { url: setting?.youtubeUrl, Icon: Youtube, label: "YouTube" },
  ].filter((s) => hasText(s.url));
}

function InfoCard({ Icon, label, value, href }) {
  if (!hasText(value)) return null;
  return (
    <div className="flex items-start gap-4 rounded-2xl bg-card border border-border p-5 soft-shadow">
      <span className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5" strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <div className="text-sm text-muted-foreground">{label}</div>
        {href ? (
          <a href={href} className="font-semibold text-foreground hover:text-primary transition-colors break-words">
            {value}
          </a>
        ) : (
          <div className="font-semibold text-foreground break-words">{value}</div>
        )}
      </div>
    </div>
  );
}

export default function ContactSection({ setting }) {
  const s = setting || {};
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot — validated server-side
  const [formError, setFormError] = useState("");

  const validate = () => {
    const e = {};
    if (!hasText(form.name)) e.name = "Please enter your name.";
    if (!hasText(form.email)) e.email = "Please enter your email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Enter a valid email address.";
    if (!hasText(form.message)) e.message = "Please enter a message.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setFormError("");
    try {
      // Server-side validation, honeypot check and per-IP rate limiting all
      // happen in submitContactMessage; the entity only accepts admin writes.
      const res = await base44.functions.invoke("submitContactMessage", {
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim(),
        message: form.message.trim(),
        website,
      });
      const data = res.data || {};
      if (data.error === "rate_limited") {
        setFormError("We've had a lot of messages from here just now. Please try again a little later.");
        return;
      }
      if (data.error) {
        setFormError("That didn't send. Please check your details and try again.");
        return;
      }
      try { base44.analytics.track({ eventName: "contact_form_submit" }); } catch {}
      setSent(true);
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch {
      setFormError("That didn't send. Please try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name, label, type = "text") => (
    <div>
      <label className="block text-sm font-medium text-foreground mb-1.5">{label}</label>
      <input
        type={type}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        className={`w-full px-4 py-3 rounded-xl border bg-card outline-none transition-colors ${
          errors[name] ? "border-destructive focus:border-destructive" : "border-border focus:border-primary"
        }`}
      />
      {errors[name] && <p className="mt-1 text-sm text-destructive">{errors[name]}</p>}
    </div>
  );

  return (
    <section id="contact" className="bg-secondary/40 border-y border-border scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad py-20">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-14">
          {/* Left: info */}
          <div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-foreground">Get in Touch</h2>
            <p className="mt-3 text-muted-foreground max-w-md">
              Questions about our apps, books, or printables? We'd love to hear from you.
            </p>

            <div className="mt-8 space-y-4">
              <InfoCard Icon={Mail} label="Email" value={s.contactEmail} href={hasText(s.contactEmail) ? `mailto:${s.contactEmail}` : null} />
              {hasText(s.contactPhone) && (
                <InfoCard Icon={Phone} label="Phone" value={s.contactPhone} href={`tel:${s.contactPhone.replace(/\s+/g, "")}`} />
              )}
              <InfoCard Icon={MapPin} label="Location" value={s.contactLocation} />
            </div>

            {socials(s).length > 0 && (
              <div className="mt-6 flex items-center gap-3">
                {socials(s).map(({ url, Icon, label }) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="w-11 h-11 rounded-xl bg-card border border-border flex items-center justify-center text-foreground/70 hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors"
                  >
                    <Icon className="w-5 h-5" strokeWidth={2} />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Right: form */}
          <div className="rounded-3xl bg-card border border-border soft-shadow p-6 md:p-8">
            {sent ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-10">
                <span className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-5">
                  <Check className="w-8 h-8" strokeWidth={2.5} />
                </span>
                <h3 className="text-2xl font-extrabold text-foreground">Message sent</h3>
                <p className="mt-2 text-muted-foreground max-w-sm">
                  Thank you for reaching out. We'll get back to you shortly.
                </p>
                <button
                  onClick={() => setSent(false)}
                  className="mt-6 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                >
                  Send another
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4" noValidate>
                <div className="grid sm:grid-cols-2 gap-4">
                  {field("name", "Name")}
                  {field("email", "Email", "email")}
                </div>
                {field("subject", "Subject")}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Message</label>
                  <textarea
                    rows={5}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className={`w-full px-4 py-3 rounded-xl border bg-card outline-none transition-colors resize-none ${
                      errors.message ? "border-destructive focus:border-destructive" : "border-border focus:border-primary"
                    }`}
                  />
                  {errors.message && <p className="mt-1 text-sm text-destructive">{errors.message}</p>}
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-coral text-coral-foreground font-semibold soft-shadow hover:bg-coral/90 transition-colors disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? "Sending…" : "Send Message"}
                </button>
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
                {formError && <p className="text-sm text-destructive">{formError}</p>}
                <p className="text-xs text-muted-foreground">
                  We only use your message to reply to you. Please don't include information about
                  your child.
                </p>
                <LegalLinks action="sending a message" />
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}