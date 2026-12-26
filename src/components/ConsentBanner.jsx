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
    <div className="relative z-30 border-b border-border bg-card px-3 py-2">
      <div className="mx-auto flex max-w-pad flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 text-sm text-foreground">
          <Cookie className="mr-1.5 inline h-4 w-4 text-primary" aria-hidden="true" />
          <span className="hidden sm:inline">Cookies keep you signed in. Analytics are optional. </span>
          <span className="sm:hidden">Cookies. </span>
          <Link to="/privacy" className="font-semibold text-primary underline underline-offset-2">
            Privacy
          </Link>
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose(false)}
            className="inline-flex min-h-[44px] items-center rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => choose(true)}
            className="inline-flex min-h-[44px] items-center rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}