import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import LegalLinks from "@/components/legal/LegalLinks";

// Quote request for a school or district. Everything the school needs to tell
// us is saved on the existing SchoolEnquiry record; nothing is promised on
// screen beyond a reply to the email given.
const FIELD =
  "w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export default function QuoteRequestForm() {
  const [form, setForm] = useState({
    school: "",
    district: "",
    name: "",
    email: "",
    teacherCount: "",
    country: "",
    poInvoiceRequired: "no",
    poReference: "",
    message: "",
  });
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.school.trim() || !form.name.trim() || !form.email.trim()) {
      setError("Please add the school, your name and your email.");
      return;
    }
    setStatus("sending");
    try {
      await base44.functions.invoke("submitSchoolEnquiry", {
        ...form,
        poInvoiceRequired: form.poInvoiceRequired === "yes",
        source: "schools",
        honeypot,
      });
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      setError(
        err?.response?.status === 429
          ? "That is a few requests in a row. Please try again later."
          : "We could not send that. Please try again."
      );
    }
  };

  if (status === "sent") {
    return (
      <div className="rounded-2xl border border-primary/25 bg-secondary/60 p-6 sm:p-8">
        <CheckCircle2 className="w-8 h-8 text-primary" />
        <p className="mt-3 text-lg font-bold text-foreground">
          Thanks - we have your request. We will reply to the email you gave us.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-5 sm:p-7 soft-shadow">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-bold text-foreground">School or district name</span>
          <input className={`${FIELD} mt-1.5`} value={form.school} onChange={set("school")} maxLength={120} required />
        </label>
        <label className="block">
          <span className="text-sm font-bold text-foreground">District or trust (optional)</span>
          <input className={`${FIELD} mt-1.5`} value={form.district} onChange={set("district")} maxLength={120} />
        </label>
        <label className="block">
          <span className="text-sm font-bold text-foreground">Your name</span>
          <input className={`${FIELD} mt-1.5`} value={form.name} onChange={set("name")} maxLength={80} required />
        </label>
        <label className="block">
          <span className="text-sm font-bold text-foreground">Your email</span>
          <input type="email" className={`${FIELD} mt-1.5`} value={form.email} onChange={set("email")} required />
        </label>
        <label className="block">
          <span className="text-sm font-bold text-foreground">Number of teachers</span>
          <input
            type="number"
            min="1"
            className={`${FIELD} mt-1.5`}
            value={form.teacherCount}
            onChange={set("teacherCount")}
            maxLength={40}
          />
        </label>
        <label className="block">
          <span className="text-sm font-bold text-foreground">Country</span>
          <input className={`${FIELD} mt-1.5`} value={form.country} onChange={set("country")} maxLength={60} />
        </label>
      </div>

      <fieldset className="mt-5">
        <legend className="text-sm font-bold text-foreground">Do you need purchase-order invoicing?</legend>
        <div className="mt-2 flex gap-3">
          {["yes", "no"].map((value) => (
            <label
              key={value}
              className={`cursor-pointer rounded-xl border px-4 py-2 text-sm font-semibold capitalize ${
                form.poInvoiceRequired === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground/80"
              }`}
            >
              <input
                type="radio"
                name="po"
                value={value}
                checked={form.poInvoiceRequired === value}
                onChange={set("poInvoiceRequired")}
                className="sr-only"
              />
              {value}
            </label>
          ))}
        </div>
      </fieldset>

      {form.poInvoiceRequired === "yes" && (
        <label className="mt-4 block">
          <span className="text-sm font-bold text-foreground">PO reference (optional)</span>
          <input className={`${FIELD} mt-1.5`} value={form.poReference} onChange={set("poReference")} maxLength={60} />
        </label>
      )}

      <label className="mt-4 block">
        <span className="text-sm font-bold text-foreground">Anything else? (optional)</span>
        <textarea className={`${FIELD} mt-1.5 min-h-[96px]`} value={form.message} onChange={set("message")} maxLength={4000} />
      </label>

      <input
        type="text"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
        name="company_website"
      />

      {error && <p className="mt-4 text-sm font-semibold text-destructive">{error}</p>}

      <button
        type="submit"
        disabled={status === "sending"}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-coral px-6 py-3 text-sm font-bold text-coral-foreground disabled:opacity-60"
      >
        {status === "sending" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        Send request
      </button>
      <LegalLinks className="mt-3" action="sending this request" />
    </form>
  );
}