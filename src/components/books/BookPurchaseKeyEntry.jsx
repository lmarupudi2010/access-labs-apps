import React, { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

// "Unlock with your purchase key" for a book bought on Gumroad. The key is in the
// receipt email; the server checks it against this book's own Gumroad product and
// records the unlock, which then opens the read-along for the whole family.
export default function BookPurchaseKeyEntry({ book, isSignedIn, onUnlocked }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [status, setStatus] = useState("idle"); // idle | saving | ok | failed
  const [message, setMessage] = useState("");

  if (!book) return null;

  if (!isSignedIn) {
    return (
      <div className="rounded-2xl border border-border bg-muted/40 p-4">
        <p className="text-sm font-bold text-foreground">Bought this book?</p>
        <p className="mt-1 text-sm text-muted-foreground">
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>{" "}
          first, then enter the purchase key from your Gumroad receipt email to unlock this book.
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
      const res = await base44.functions.invoke("verifyBookPurchaseKey", {
        bookId: book.id,
        licenseKey: value,
      });
      data = (res && res.data) || null;
    } catch {
      data = null;
    }
    if (data && data.active) {
      setStatus("ok");
      setMessage("You're in — this book's read-along is unlocked.");
      if (onUnlocked) onUnlocked();
    } else if (data && data.reason === "not_configured") {
      setStatus("failed");
      setMessage("Book keys aren't switched on yet — please check back soon.");
    } else {
      setStatus("failed");
      setMessage("We couldn't unlock this book with that key. You'll find it in your Gumroad receipt email.");
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-bold text-foreground">Bought this book?</p>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
        >
          <KeyRound className="w-4 h-4" /> Unlock with your purchase key
        </button>
      ) : (
        <form onSubmit={submit} noValidate className="mt-3 space-y-2">
          <label htmlFor="book-purchase-key" className="block text-xs text-muted-foreground">
            Your purchase key is in the Gumroad receipt email.
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="book-purchase-key"
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                if (status !== "saving") {
                  setStatus("idle");
                  setMessage("");
                }
              }}
              placeholder="Paste your purchase key"
              autoComplete="off"
              className="w-56 px-3 py-2 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={status === "saving"}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {status === "saving" ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              Unlock
            </button>
          </div>
          {message && (
            <p className={`text-xs font-semibold ${status === "ok" ? "text-primary" : "text-destructive"}`}>
              {message}
            </p>
          )}
        </form>
      )}
    </div>
  );
}