import React, { useEffect, useState } from "react";
import { ShieldCheck, X, Lock } from "lucide-react";
import { hasPin, setPin, verifyPin, resetPin } from "@/lib/parentZonePin";

// PIN gate modal. Opens from the header lock icon. First use → create PIN
// (enter twice). Subsequent use → verify. On success calls onSuccess (which
// navigates to the Parent Zone). "Forgot PIN" clears the record.
export default function PinGateModal({ open, onClose, onSuccess }) {
  const [mode, setMode] = useState("check"); // check | create | verify | forgot
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // On open, determine whether a PIN already exists.
  useEffect(() => {
    if (!open) return;
    setPin("");
    setConfirmPin("");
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
    } catch {
      setError("Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  const handleForgot = async () => {
    setBusy(true);
    await resetPin();
    setMode("create");
    setPin("");
    setConfirmPin("");
    setError("");
    setBusy(false);
  };

  const title =
    mode === "create" ? "Set a Parent Zone PIN" : mode === "verify" ? "Enter Parent Zone PIN" : "Parent Zone PIN";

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
            {mode === "create" ? <ShieldCheck className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </span>
          <h2 className="text-lg font-extrabold text-foreground">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "create"
              ? "Choose a 4-digit PIN to protect the Parent Zone."
              : "Enter your PIN to view reading activity."}
          </p>
        </div>

        <div className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            onKeyDown={(e) => e.key === "Enter" && mode !== "create" && submit()}
            placeholder="••••"
            aria-label="PIN"
            autoFocus
            className="w-full h-12 rounded-xl border border-border bg-background text-center text-2xl tracking-[0.5em] font-bold outline-none focus:border-primary"
          />
          {mode === "create" && (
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
              className="w-full h-12 rounded-xl border border-border bg-background text-center text-2xl tracking-[0.5em] font-bold outline-none focus:border-primary"
            />
          )}
          {error && <p className="text-sm text-destructive text-center">{error}</p>}
          <button
            type="button"
            onClick={submit}
            disabled={busy || pin.length < 4 || (mode === "create" && confirmPin.length < 4)}
            className="w-full h-12 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? "…" : mode === "create" ? "Set PIN & Continue" : "Unlock"}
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
        </div>
      </div>
    </div>
  );
}