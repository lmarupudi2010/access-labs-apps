import React from "react";
import { Link } from "react-router-dom";
import { Check, ArrowRight } from "lucide-react";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

// One pricing tier card on the Shop page: eyebrow, price + cadence, what the
// tier includes, and its call to action. Prices come from the caller, so the
// site owner can change them in Site Settings without touching this file.
export default function PricingTierCard({
  eyebrow,
  priceLabel,
  cadence,
  items = [],
  cta,
  ctaTo,
  variant = "button",
  highlight = false,
  ribbon,
  note,
  action,
}) {
  const storeBuild = useStoreBuild();
  return (
    <div
      className={`relative rounded-3xl bg-card p-6 md:p-8 soft-shadow border ${
        highlight ? "border-2 border-primary" : "border-border"
      }`}
    >
      {ribbon && (
        <span className="absolute -top-3 left-6 px-3 py-1 rounded-full text-xs font-bold bg-primary text-primary-foreground">
          {ribbon}
        </span>
      )}

      <div
        className={`text-xs font-bold uppercase tracking-wide ${
          highlight ? "text-primary" : "text-muted-foreground"
        }`}
      >
        {eyebrow}
      </div>

      <div className="mt-1 flex items-baseline gap-1">
        {storeBuild ? (
          <span className="text-lg font-bold text-foreground">Included with your membership</span>
        ) : (
          <>
            <span className="font-display text-3xl font-extrabold text-foreground">{priceLabel}</span>
            {cadence && <span className="text-muted-foreground font-semibold">{cadence}</span>}
          </>
        )}
      </div>

      {note && <div className="mt-2 text-sm font-semibold text-primary">{note}</div>}

      <ul className="mt-5 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-sm text-foreground">
            <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" /> {item}
          </li>
        ))}
      </ul>

      {action ? (
        <div className="mt-6">{action}</div>
      ) : variant === "link" ? (
        <Link to={ctaTo} className="mt-6 inline-flex items-center gap-1.5 text-primary font-semibold text-sm">
          {cta} <ArrowRight className="w-4 h-4" />
        </Link>
      ) : (
        <Link
          to={ctaTo}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          {cta} <ArrowRight className="w-4 h-4" />
        </Link>
      )}
    </div>
  );
}