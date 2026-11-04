import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { KeyRound, Loader2 } from "lucide-react";

// Redeem an access code on the locked reader screen. The code is checked and the
// unlock written server-side; a guest is told to sign in first, since access is
// saved to the reader's own account.
export default function AccessCodeForm({ onRedeemed }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setError("");
    setDone("");
    try {
      const res = await base44.functions.invoke("redeemAccessCode", { code });
      const data = (res && res.data) || {};
      if (!data.ok) {
        setError(data.message || "That code didn't work. Please try again.");
        return;
      }
      setDone(
        data.duration_days
          ? `Unlocked — you have ${data.duration_days} days to enjoy it.`
          : "Unlocked — enjoy your reading."
      );
      setCode("");
      if (onRedeemed) onRedeemed(data);
    } catch (err) {
      setError(
        (err && err.response && err.response.data && err.response.data.message) ||
          "That code didn't work. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="mt-8 mx-auto w-full max-w-md text-left rounded-2xl border border-border bg-card p-5 soft-shadow"
    >
      <label htmlFor="access-code" className="flex items-center gap-2 text-sm font-bold text-foreground">
        <KeyRound className="w-4 h-4 text-primary" /> Have a code or password?
      </label>
      <p className="mt-1 text-sm text-muted-foreground">
        Enter it to open this book — or every book, if your code covers the collection.
      </p>
      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <input
          id="access-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Your access code"
          autoComplete="one-time-code"
          spellCheck={false}
          className="flex-1 h-11 rounded-xl border border-input bg-background px-3 text-sm font-semibold uppercase tracking-wide text-foreground placeholder:normal-case placeholder:font-normal placeholder:tracking-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          type="submit"
          disabled={busy || !code.trim()}
          className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          {busy ? "Checking…" : "Unlock"}
        </button>
      </div>
      {error && <p className="mt-3 text-sm font-semibold text-destructive">{error}</p>}
      {done && <p className="mt-3 text-sm font-semibold text-primary">{done}</p>}
    </form>
  );
}