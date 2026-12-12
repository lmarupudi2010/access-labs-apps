import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { KeyRound, Loader2 } from "lucide-react";
import { savePendingAccessCode } from "@/lib/pendingAccessCode";
import { savePromoPass } from "@/lib/promoPass";

// Redeem an access code on the locked reader screen. A signed-in reader is
// unlocked straight away; a brand-new visitor gets the code checked, then is
// offered a free account, and the same code is applied when they come back.
export default function AccessCodeForm({
  onRedeemed,
  initialCode = "",
  title = "Have a code or password?",
  helper = "Enter it to open this book — or every book, if your code covers the collection. No payment needed.",
  autoFocus = false,
}) {
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [note, setNote] = useState("");

  const returnTo = window.location.pathname + window.location.search;
  const withReturnTo = (path) => `${path}?returnTo=${encodeURIComponent(returnTo)}`;

  const submit = async (e) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setError("");
    setDone("");
    setNote("");
    try {
      const res = await base44.functions.invoke("redeemAccessCode", { code });
      const data = (res && res.data) || {};
      if (!data.ok) {
        if (data.reason === "auth_required" && data.code_valid) {
          savePendingAccessCode(code);
          setNote(
            data.message ||
              "That code is valid. Create a free account and it will be applied for you."
          );
          return;
        }
        setError(data.message || "That code didn't work. Please try again.");
        return;
      }
      // A visitor with no account is handed a free-week pass instead of an
      // entitlement; keeping it here is what lets the reader open in place.
      savePromoPass(data, code);
      setDone(
        data.duration_days
          ? `Unlocked — you have ${data.duration_days} ${
              Number(data.duration_days) === 1 ? "day" : "days"
            } to enjoy it.`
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
        <KeyRound className="w-4 h-4 text-primary" /> {title}
      </label>
      <p className="mt-1 text-sm text-muted-foreground">{helper}</p>
      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <input
          id="access-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Your access code"
          autoFocus={autoFocus}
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
      {note && (
        <div className="mt-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
          <p className="text-sm font-semibold text-foreground">{note}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Link
              to={withReturnTo("/register")}
              className="inline-flex items-center justify-center h-10 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              Create a free account
            </Link>
            <Link
              to={withReturnTo("/login")}
              className="inline-flex items-center justify-center h-10 px-4 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors"
            >
              I already have an account
            </Link>
          </div>
        </div>
      )}
      {error && <p className="mt-3 text-sm font-semibold text-destructive">{error}</p>}
      {done && <p className="mt-3 text-sm font-semibold text-primary">{done}</p>}
    </form>
  );
}