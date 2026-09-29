import React, { useEffect, useState } from "react";
import { ShieldCheck, X, Lock, Mail } from "lucide-react";
import { hasPin, setPin, verifyPin, requestPinReset, resetPinWithCode } from "@/lib/parentZonePin";

// PIN gate modal. Opens from the header lock icon. First use → create PIN
// (enter twice). Subsequent use → verify. "Forgot PIN" emails a one-time code
// to the signed-in parent's own address; only that code can set a new PIN, so
// the gate cannot be opened from the screen alone.

const MESSAGES = {
  locked: "Too many attempts. Please wait a few minutes and try again.",
  rate_limited: "Too many attempts. Please wait a few minutes and try again.",
  invalid_code: "That code isn't right. Please check your email and try again.",
  code_expired: "That code has expired. Send yourself a new one.",
  too_many_attempts: "Too many attempts. Send yourself a new code.",
  current_pin_required: "Enter your current PIN to change it.",
};

function messageFor(err, fallback) {
  const code = (err && (err.code || err.message)) || "";
  return MESSAGES[code] || fallback;
}

export default function PinGateModal({ open, onClose, onSuccess }) {
  const [mode, setMode] = useState("check"); // check | create | verify | reset
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // On open, determine whether a PIN already exists.
  useEffect(() => {
    if (!open) return;
    setPin("");
    setConfirmPin("");
    setCode("");
    setSentTo("");
    setError("");
    setBusy(true);
    (async () => {
      const exists = await hasPin();
      setMode(exists ? "verify" : "create");
      setBusy(false);
    })();
  }, [open]);

  if (!open) return null;

  const submit = async () => {
    setError("");
    if (mode === "reset") {
      if (!/^\d{6}$/.test(code)) {
        setError("Enter the 6-digit code from your email.");
        return;
      }
      if (!/^\d{4}$/.test(pin)) {
        setError("Choose a 4-digit PIN.");
        return;
      }
      if (pin !== confirmPin) {
        setError("PINs don't match.");
        return;
      }
      setBusy(true);
      try {
        await resetPinWithCode(code, pin);
        onSuccess();
      } catch (e) {
        setError(messageFor(e, "That code didn't work. Please try again."));
        setBusy(false);
      }
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError("Enter a 4-digit PIN.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "create") {
        if (pin !== confirmPin) {
          setError("PINs don't match.");
          setBusy(false);
          return;
        }
        await setPin(pin);
        onSuccess();
        return;
      }
      if (mode === "verify") {
        const ok = await verifyPin(pin);
        if (!ok) {
          setError("Incorrect PIN.");
          setBusy(false);
          return;
        }
        onSuccess();
        return;
      }
    } catch (e) {
      setError(messageFor(e, "Something went wrong. Please try again."));
      setBusy(false);
    }
  };

  const handleForgot = async () => {
    setBusy(true);
    setError("");
    try {
      const email = await requestPinReset();
      setSentTo(email || "");
      setMode("reset");
      setPin("");
      setConfirmPin("");
      setCode("");
    } catch (e) {
      setError(messageFor(e, "We couldn't send a reset code. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === "create"
      ? "Set a Parent Zone PIN"
      : mode === "reset"
      ? "Reset Parent Zone PIN"
      : mode === "verify"
      ? "Enter Parent Zone PIN"
      : "Parent Zone PIN";

  const inputClass =
    "w-full h-12 rounded-xl border border-border bg-background text-center font-bold outline-none focus:border-primary";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-foreground/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-card border border-border rounded-2xl shadow-2xl p-6 animate-fade-up">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 p-2 rounded-lg hover:bg-muted"
        >
          <X className="w-5 h-5 text-muted-foreground" />
        </button>
        <div className="flex flex-col items-center text-center mb-5">
          <span className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
            {mode === "create" ? (
              <ShieldCheck className="w-6 h-6" />
            ) : mode === "reset" ? (
              <Mail className="w-6 h-6" />
            ) : (
              <Lock className="w-6 h-6" />
            )}
          </span>
          <h2 className="text-lg font-extrabold text-foreground">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "create"
              ? "Choose a 4-digit PIN to protect the Parent Zone."
              : mode === "reset"
              ? sentTo
                ? `We emailed a 6-digit code to ${sentTo}. It expires in 10 minutes.`
                : "Enter the code we emailed you and choose a new PIN."
              : "Enter your PIN to view reading activity."}
          </p>
        </div>

        <div className="space-y-3">
          {mode === "reset" && (
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="000000"
              aria-label="Reset code"
              autoFocus
              className={`${inputClass} text-2xl tracking-[0.4em]`}
            />
          )}
          {mode !== "verify" && (
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              onKeyDown={(e) => e.key === "Enter" && (mode === "verify" || confirmPin.length === 4) && submit()}
              placeholder={mode === "reset" ? "New PIN" : "••••"}
              aria-label={mode === "reset" ? "New PIN" : "PIN"}
              autoFocus={mode === "create"}
              className={`${inputClass} text-2xl tracking-[0.5em]`}
            />
          )}
          {mode === "verify" && (
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="••••"
              aria-label="PIN"
              autoFocus
              className={`${inputClass} text-2xl tracking-[0.5em]`}
            />
          )}
          {(mode === "create" || mode === "reset") && (
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="Confirm PIN"
              aria-label="Confirm PIN"
              className={`${inputClass} text-2xl tracking-[0.5em]`}
            />
          )}
          {error && <p className="text-sm text-destructive text-center">{error}</p>}
          <button
            type="button"
            onClick={submit}
            disabled={
              busy ||
              (mode === "reset" ? code.length < 6 || pin.length < 4 || confirmPin.length < 4 : pin.length < 4) ||
              (mode === "create" && confirmPin.length < 4)
            }
            className="w-full h-12 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? "…" : mode === "create" ? "Set PIN & Continue" : mode === "reset" ? "Set New PIN" : "Unlock"}
          </button>
          {mode === "verify" && (
            <button
              type="button"
              onClick={handleForgot}
              disabled={busy}
              className="w-full text-sm text-muted-foreground hover:text-primary transition-colors py-1"
            >
              Forgot PIN?
            </button>
          )}
          {mode === "reset" && (
            <button
              type="button"
              onClick={handleForgot}
              disabled={busy}
              className="w-full text-sm text-muted-foreground hover:text-primary transition-colors py-1"
            >
              Send a new code
            </button>
          )}
        </div>
      </div>
    </div>
  );
}