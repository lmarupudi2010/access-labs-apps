import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Sparkles, X } from "lucide-react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { promoPassActive } from "@/lib/promoPass";

// Site-wide offer strip. Its words, link label, code and last day live in Site
// Settings, so the offer can be changed or switched off without touching code.
const DISMISS_KEY = "ala_offer_banner_hidden";

// Pages with their own focused frame stay clean: the code page itself, the
// reader, a class screen and checkout.
const HIDDEN_PREFIXES = ["/redeem", "/read-along/", "/classroom/", "/checkout"];

function alreadyDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

// A browser that has already redeemed the free week is not asked to redeem it
// again: the strip says the week is open and leads to the read-along shelf.
const freeWeekUnlocked = promoPassActive;

export default function OfferBanner() {
  const { setting } = useSiteSetting();
  const { pathname } = useLocation();
  const [dismissed, setDismissed] = useState(alreadyDismissed);

  if (dismissed || !setting?.bannerEnabled) return null;
  // The home hero already carries the same seven-day line under its buttons, so
  // the strip would only repeat it there.
  if (pathname === "/") return null;
  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;

  if (setting.bannerEndsOn) {
    const lastDay = new Date(`${String(setting.bannerEndsOn).slice(0, 10)}T23:59:59`);
    if (Number.isFinite(lastDay.getTime()) && lastDay.getTime() < Date.now()) return null;
  }

  const unlocked = freeWeekUnlocked();
  const text = unlocked
    ? "Your free week is unlocked. Every read-along is open to you."
    : setting.bannerText || "Seven days of every read-along, free with READFREE7 — no card, no plan.";
  const ctaLabel = unlocked ? "Start reading" : setting.bannerCtaLabel || "Redeem your code";
  const href = unlocked
    ? "/read"
    : setting.bannerCode
      ? `/redeem?code=${encodeURIComponent(setting.bannerCode)}`
      : "/redeem";

  const close = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Dismissing without storage still hides it for this visit.
    }
    setDismissed(true);
  };

  return (
    <div role="region" aria-label="Free access offer" className="relative bg-primary text-primary-foreground">
      <div className="container-pad mx-auto max-w-pad flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2.5 pr-10 text-center">
        <Sparkles className="hidden sm:block w-4 h-4 shrink-0 text-accent" aria-hidden="true" />
        <p className="text-sm font-semibold">{text}</p>
        <Link
          to={href}
          className="text-sm font-bold underline underline-offset-4 decoration-accent decoration-2 hover:text-accent transition-colors"
        >
          {ctaLabel}
        </Link>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label="Dismiss this offer"
        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-primary-foreground/80 hover:text-primary-foreground hover:bg-white/10 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}