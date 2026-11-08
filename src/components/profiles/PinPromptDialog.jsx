import React, { useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { verifyPin } from "@/lib/parentZonePin";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Leaving a child's profile asks for the Parent Zone PIN, but only because a PIN
// already exists — reused, never a second PIN store.
export default function PinPromptDialog({ open, onOpenChange, onVerified }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await verifyPin(pin);
      setPin("");
      onOpenChange?.(false);
      onVerified?.();
    } catch (e) {
      setError(
        e.code === "locked"
          ? "Too many tries. Please wait five minutes and try again."
          : e.code === "rate_limited" || e.code === "too_many_attempts"
            ? "Too many tries. Please wait a moment and try again."
            : "That PIN didn't match. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="w-4 h-4" /> Enter the parent PIN
          </DialogTitle>
          <DialogDescription>
            A PIN is set on this account, so leaving a child's profile needs it.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Input
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="4 digits"
            aria-label="Parent PIN"
            className="text-center tracking-[0.5em] text-lg"
          />
          {error && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {error}
            </p>
          )}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)} className="rounded-xl">
              Cancel
            </Button>
            <Button type="submit" disabled={busy || pin.length !== 4} className="rounded-xl">
              {busy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />} Unlock
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}