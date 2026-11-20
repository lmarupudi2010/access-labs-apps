import React, { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, Loader2, Lock, Sparkles } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import { redeemPhonicsCode } from "@/lib/phonicsPass";

// The lock on Learn to Read. One code opens the whole strand for seven days —
// no account, no card. Nothing the child types here is kept.
export default function PhonicsGate({ setting, onUnlocked }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setError("");
    const result = await redeemPhonicsCode(code);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setCode("");
    onUnlocked();
  };

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Learn to Read · open with a code for 7 days | Access Labs Apps",
        description:
          "A gentle phonics path for ages 3–7. Enter your access code to open every unit free for seven days.",
        path: "/learn-to-read",
      }}
    >
      <div className="container-pad mx-auto max-w-xl py-12">
        <div className="rounded-3xl border border-border bg-card p-6 md:p-9 soft-shadow text-center">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/20 text-accent-foreground text-xs font-bold uppercase tracking-wide">
            <Sparkles className="w-4 h-4" /> Ages 3–7
          </span>

          <h1 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground text-balance">
            Learn to Read is open with a code
          </h1>
          <p className="mt-3 text-muted-foreground">
            Learn to Read is a phonics path: the link between letters and the sounds they make. Twelve
            gentle units take a child from hearing each sound, to finding it, to blending it into a real
            word, then reading a little book made only from sounds they already know. Enter your code and
            the whole path opens free for seven days.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Made for children aged 3 to 7 and the grown-ups reading with them.{" "}
            <Link to="/membership" className="font-semibold text-primary underline underline-offset-2">
              See what a membership includes
            </Link>
            .
          </p>

          <form onSubmit={submit} className="mt-6 text-left">
            <label htmlFor="phonics-code" className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Lock className="w-4 h-4 text-primary" /> Your access code
            </label>
            <div className="mt-2 flex flex-col sm:flex-row gap-2">
              <input
                id="phonics-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="The code you were given"
                autoComplete="one-time-code"
                spellCheck={false}
                className="flex-1 h-12 rounded-xl border border-input bg-background px-3 text-sm font-semibold uppercase tracking-wide text-foreground placeholder:normal-case placeholder:font-normal placeholder:tracking-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <button
                type="submit"
                disabled={busy || !code.trim()}
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition-colors disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                {busy ? "Checking…" : "Unlock"}
              </button>
            </div>
            {error ? <p className="mt-3 text-sm font-semibold text-destructive">{error}</p> : null}
          </form>

          <p className="mt-5 text-sm text-muted-foreground">
            No code yet?{" "}
            <Link to="/redeem" className="font-semibold text-primary hover:underline">
              Get one here
            </Link>{" "}
            — it opens the stories too.
          </p>
        </div>
      </div>
    </PageShell>
  );
}