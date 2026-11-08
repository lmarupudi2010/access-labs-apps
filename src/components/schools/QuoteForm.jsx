import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import LegalLinks from "@/components/legal/LegalLinks";

// "Request a quote" on /ForSchools. Name, school, email, class size and an
// optional message go to SchoolEnquiry through the submitSchoolEnquiry function
// (validated and rate-limited server-side). Success is shown inline.
export default function QuoteForm() {
  const [form, setForm] = useState({ name: "", school: "", email: "", classSize: "", message: "" });
  const [website, setWebsite] = useState(""); // honeypot
  const [state, setState] = useState("idle"); // idle | saving | done | invalid | limited | error

  const set = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    if (state !== "saving") setState("idle");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.school.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setState("invalid");
      return;
    }
    setState("saving");
    try {
      const res = await base44.functions.invoke("submitSchoolEnquiry", {
        ...form,
        source: "for_schools",
        website,
      });
      const data = res.data || {};
      setState(data.error === "rate_limited" ? "limited" : data.error ? "error" : "done");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <div role="status" className="rounded-3xl border border-primary/25 bg-primary/5 p-6 md:p-8">
        <h3 className="font-display text-2xl font-extrabold text-foreground">Thank you — we have your request.</h3>
        <p className="mt-2 text-muted-foreground">
          We&rsquo;ll reply to {form.email} with a quote and an invoice or purchase order option for{" "}
          {form.school}.
        </p>
      </div>
    );
  }

  const field =
    "mt-1 w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary";

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl border border-border bg-card p-6 md:p-8 soft-shadow">
      <h3 className="font-display text-2xl font-extrabold text-foreground">Request a quote</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Tell us about your class and we&rsquo;ll send a quote. Invoices and purchase orders are welcome.
      </p>

      <div className="mt-5 grid sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-semibold text-foreground">Your name</span>
          <input value={form.name} onChange={set("name")} autoComplete="name" className={field} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-foreground">School</span>
          <input value={form.school} onChange={set("school")} autoComplete="organization" className={field} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-foreground">Email</span>
          <input type="email" value={form.email} onChange={set("email")} autoComplete="email" className={field} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-foreground">Class size</span>
          <input
            value={form.classSize}
            onChange={set("classSize")}
            placeholder="e.g. 28 children, 2 classes"
            className={field}
          />
        </label>
      </div>

      <label className="mt-4 block">
        <span className="text-sm font-semibold text-foreground">Anything else?</span>
        <textarea
          value={form.message}
          onChange={set("message")}
          rows={4}
          placeholder="Year groups, invoice details, when you'd like to start…"
          className={field}
        />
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

      <button
        type="submit"
        disabled={state === "saving"}
        className="mt-5 inline-flex items-center justify-center px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
      >
        {state === "saving" ? "Sending…" : "Request a quote"}
      </button>

      {state === "invalid" && (
        <p className="mt-2 text-sm text-destructive">Please add your name, school and a valid email.</p>
      )}
      {state === "limited" && (
        <p className="mt-2 text-sm text-destructive">
          Too many requests from here just now — please try again later.
        </p>
      )}
      {state === "error" && (
        <p className="mt-2 text-sm text-destructive">That didn&rsquo;t send. Please try again in a moment.</p>
      )}
      <LegalLinks className="mt-3" />
    </form>
  );
}