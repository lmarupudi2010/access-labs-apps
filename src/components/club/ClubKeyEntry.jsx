import React, { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, Loader2, Check } from "lucide-react";

// "Already a member? Enter your Club key" — the key is in the Gumroad receipt email.
// Used on the Club page and on locked read-along pages.
export default function ClubKeyEntry({ isSignedIn, isActive, checking, verify, onActivated }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [status, setStatus] = useState("idle"); // idle | saving | ok | failed
  const [message, setMessage] = useState("");

  if (isActive) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4">
        <Check className="w-5 h-5 text-primary mt-0.5" />
        <p className="text-sm text-foreground">
          You&rsquo;re a Read-Along Club member — every story is unlocked.
        </p>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="rounded-2xl border border-border bg-muted/40 p-4">
        <p className="text-sm font-bold text-foreground">Already a member?</p>
        <p className="mt-1 text-sm text-muted-foreground">
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>{" "}
          first, then enter the Club key from your Gumroad receipt email to unlock your stories.
        </p>
      </div>
    );
  }

  const submit = async (event) => {
    event.preventDefault();
    const value = key.trim();
    if (value.length < 4) {
      setStatus("failed");
      setMessage("That key looks too short — copy it from your Gumroad receipt email.");
      return;
    }
    setStatus("saving");
    let data = null;
    try {
      data = await verify(value);
    } catch {
      data = null;
    }
    if (data && data.active) {
      setStatus("ok");
      setMessage("You&rsquo;re in — every story is unlocked.");
      if (onActivated) onActivated();
    } else if (data && data.reason === "not_configured") {
      setStatus("failed");
      setMessage("Club keys aren&rsquo;t switched on yet — please check back soon.");
    } else {
      setStatus("failed");
      setMessage("We couldn&rsquo;t activate that key. You&rsquo;ll find it in your Gumroad receipt email.");
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-bold text-foreground">Already a member?</p>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
        >
          <KeyRound className="w-4 h-4" /> Enter your Club key
        </button>
      ) : (
        <form onSubmit={submit} noValidate className="mt-3 space-y-2">
          <label htmlFor="club-key" className="block text-xs text-muted-foreground">
            Your Club key is in the Gumroad receipt email.
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="club-key"
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                if (status !== "saving") {
                  setStatus("idle");
                  setMessage("");
                }
              }}
              placeholder="Paste your Club key"
              autoComplete="off"
              className="w-56 px-3 py-2 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={checking || status === "saving"}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {checking || status === "saving" ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              Unlock
            </button>
          </div>
          {message && (
            <p
              className={`text-xs font-semibold ${status === "ok" ? "text-primary" : "text-destructive"}`}
              dangerouslySetInnerHTML={{ __html: message }}
            />
          )}
        </form>
      )}
    </div>
  );
}