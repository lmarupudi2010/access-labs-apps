import React, { useState } from "react";
import { base44 } from "@/api/base44Client";

// "Join the waitlist" under an app that is not launched yet: the visitor leaves an
// email and we save it against the app's name in the Subscriber entity.
export default function AppWaitlistButton({ appName }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | saving | done | invalid | error

  const submit = async (event) => {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setState("invalid");
      return;
    }
    setState("saving");
    try {
      await base44.entities.Subscriber.create({ email: value, product_title: appName });
      setState("done");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <p className="text-xs font-semibold text-primary">
        Thanks &mdash; we&rsquo;ll email you when it launches.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-xl border border-primary/30 text-primary text-xs font-semibold text-center hover:bg-primary/10 transition-colors"
      >
        Join the waitlist
      </button>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state !== "saving") setState("idle");
          }}
          placeholder="you@email.com"
          aria-label="Email address"
          className="w-full sm:w-44 px-3 py-2 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          type="submit"
          disabled={state === "saving"}
          className="w-full sm:w-auto px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
        >
          {state === "saving" ? "Saving…" : "Join"}
        </button>
      </div>
      {state === "invalid" && <p className="text-xs text-destructive">Please check that email address.</p>}
      {state === "error" && <p className="text-xs text-destructive">That didn&rsquo;t save — please try again.</p>}
    </form>
  );
}