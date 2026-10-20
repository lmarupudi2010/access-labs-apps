import React from "react";
import { Link } from "react-router-dom";
import { Check, ArrowRight } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// Clear free-vs-paid breakdown for the Shop page. The free tier lists what's
// always free; the paid tier shows the All Access Books subscription from
// SiteSetting. Individual paid downloads live in the product grid above.
export default function ShopPricingSection({ setting }) {
  const planName = hasText(setting?.subscriptionPlanName) ? setting.subscriptionPlanName : "All Access Books";
  const price = Number.isFinite(setting?.subscriptionPrice) ? setting.subscriptionPrice : 24.99;

  const freeItems = [
    "Safety & wellbeing printables",
    "Dietitian advice guides",
    "Age-banded weekly menus",
    "Activity sheets & coloring pages",
  ];
  const paidItems = [
    "Every original book, ad-free",
    "Read-along with word-level karaoke",
    "Word glossary & discussion questions",
    "Parent companion AI agent",
  ];

  return (
    <section className="grid md:grid-cols-2 gap-6">
      <div className="rounded-3xl border border-border bg-card p-6 md:p-8 soft-shadow">
        <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Always free</div>
        <div className="mt-1 font-display text-3xl font-extrabold text-foreground">$0</div>
        <ul className="mt-5 space-y-2.5">
          {freeItems.map((f) => (
            <li key={f} className="flex items-start gap-2.5 text-sm text-foreground">
              <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" /> {f}
            </li>
          ))}
        </ul>
        <Link to="/Catalog/Printables" className="mt-6 inline-flex items-center gap-1.5 text-primary font-semibold text-sm">
          Browse free printables <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="rounded-3xl border-2 border-primary bg-card p-6 md:p-8 soft-shadow relative">
        <span className="absolute -top-3 left-6 px-3 py-1 rounded-full text-xs font-bold bg-primary text-primary-foreground">
          Best value
        </span>
        <div className="text-xs font-bold uppercase tracking-wide text-primary">{planName}</div>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="font-display text-3xl font-extrabold text-foreground">${price.toFixed(2)}</span>
          <span className="text-muted-foreground font-semibold">/month</span>
        </div>
        <ul className="mt-5 space-y-2.5">
          {paidItems.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-sm text-foreground">
              <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" /> {p}
            </li>
          ))}
        </ul>
        <Link to="/Catalog/Books" className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors">
          Start {planName} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}