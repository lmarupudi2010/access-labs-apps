import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Cookie } from "lucide-react";
import { readConsent, replaySavedConsent, saveConsent } from "@/lib/consent";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

// Blocks non-essential analytics until the visitor chooses. Accept and Decline
// are the same shape and size; nothing is pre-ticked.
export default function ConsentBanner() {
  const [open, setOpen] = useState(false);
  const storeBuild = useStoreBuild();

  useEffect(() => {
    replaySavedConsent();
    setOpen(!readConsent());
    const reopen = () => setOpen(true);
    window.addEventListener("accesslabs-consent-open", reopen);
    return () => window.removeEventListener("accesslabs-consent-open", reopen);
  }, []);

  const choose = (analytics) => {
    saveConsent(analytics);
    setOpen(false);
  };

  // A store build loads no analytics at all, so there is nothing to consent to.
  if (storeBuild || !open) return null;

  return (
    <div className="relative z-30 border-b border-border bg-card px-3 py-3 sm:px-4">
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card text-foreground shadow-2xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Cookie className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="font-bold leading-snug">Cookies and analytics</p>
            <p className="mt-1 text-sm text-muted-foreground">
              We use essential storage to keep you signed in and to remember this choice. With your
              permission we also count page views and downloads so we know which stories help
              families. Read how we handle data in our{" "}
              <Link to="/privacy" className="text-primary underline underline-offset-2">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => choose(false)}
            className="h-11 rounded-xl border border-border bg-background font-semibold text-foreground hover:bg-muted transition-colors"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => choose(true)}
            className="h-11 rounded-xl border border-border bg-background font-semibold text-foreground hover:bg-muted transition-colors"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}