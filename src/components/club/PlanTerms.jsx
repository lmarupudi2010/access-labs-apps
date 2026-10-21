import React from "react";
import { ArrowRight } from "lucide-react";
import WaitlistForm from "@/components/shop/WaitlistForm";

const LINK = "inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors";

// The terms one plan offers in the visitor's own currency. A term whose checkout link
// for that currency is not set yet shows "Coming soon" with a notify-me form instead
// of a button that would lead nowhere.
export default function PlanTerms({ plan }) {
  if (!plan.terms.length) return null;

  return (
    <div className="space-y-3">
      {plan.terms.map((term) => (
        <div key={term.key} className="rounded-2xl border border-border p-4 text-left">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-foreground">{term.label}</div>
              <div className="text-sm text-muted-foreground">
                {term.price}
                {term.unit}
              </div>
            </div>

            {term.url ? (
              term.provider === "gumroad" ? (
                <a
                  href={term.url}
                  target="_blank"
                  rel="noopener"
                  data-gumroad-overlay-checkout="true"
                  data-testid="buy-button"
                  className={`gumroad-button ${LINK}`}
                >
                  Join <ArrowRight className="w-4 h-4" />
                </a>
              ) : (
                <a href={term.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                  Join <ArrowRight className="w-4 h-4" />
                </a>
              )
            ) : (
              <span className="inline-flex items-center px-4 py-2.5 rounded-2xl bg-muted text-muted-foreground font-semibold cursor-not-allowed">
                Coming soon
              </span>
            )}
          </div>

          {!term.url && <WaitlistForm planTier={plan.tier} source="club_plans" />}
        </div>
      ))}
    </div>
  );
}