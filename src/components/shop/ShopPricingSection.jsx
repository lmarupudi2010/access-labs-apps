import React from "react";
import { hasText } from "@/lib/homeUtils";
import PricingTierCard from "@/components/shop/PricingTierCard";
import AllAccessButton from "@/components/shared/AllAccessButton";

// Clear free-vs-paid breakdown for the Shop page: the always-free tier, the
// monthly All Access Books plan, and the annual plan that includes every book
// and every printable. Prices come from SiteSetting; each tier's included
// content count comes from the live published catalog, so a plan never claims
// more than has actually been released.
export default function ShopPricingSection({ setting, counts }) {
  const planName = hasText(setting?.subscriptionPlanName) ? setting.subscriptionPlanName : "All Access Books";
  const monthlyPrice = Number.isFinite(setting?.subscriptionPrice) ? setting.subscriptionPrice : 24.99;
  const annualPrice = Number.isFinite(setting?.subscriptionAnnualPrice) ? setting.subscriptionAnnualPrice : 200;

  // Released content: published books, plus every published printable sheet
  // (catalog printables and safety printables).
  const books = counts ? counts.books || 0 : 0;
  const printables = counts ? (counts.printables || 0) + (counts.safety || 0) : 0;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  const freeNote = printables > 0 ? `${plural(printables, "printable")} free right now` : null;
  const monthlyNote = books > 0 ? `All ${plural(books, "book")} included` : null;
  const annualParts = [
    books > 0 && `all ${plural(books, "book")}`,
    printables > 0 && `all ${plural(printables, "printable")}`,
  ].filter(Boolean);
  const annualNote = annualParts.length ? annualParts.join(" · ") : null;

  const freeItems = [
    "Safety & wellbeing printables",
    "Dietitian advice guides",
    "Age-banded weekly menus",
    "Activity sheets & coloring pages",
  ];
  const monthlyItems = [
    "Every original book, ad-free",
    "Read-along with word-level karaoke",
    "Word glossary & discussion questions",
    "Parent companion AI agent",
  ];
  const annualItems = [
    "All books: every original title, ad-free",
    "All printables: every sheet in the shop, included",
    "Read-along with word-level karaoke",
    "Word glossary & discussion questions",
    "Parent companion AI agent",
  ];

  return (
    <section className="grid gap-6 md:grid-cols-3">
      <PricingTierCard
        eyebrow="Always free"
        priceLabel="$0"
        note={freeNote}
        items={freeItems}
        cta="Browse free printables"
        ctaTo="/Catalog/Printables"
        variant="link"
      />

      <PricingTierCard
        eyebrow={planName}
        priceLabel={`$${monthlyPrice.toFixed(2)}`}
        cadence="/month"
        note={monthlyNote}
        items={monthlyItems}
        action={
          <AllAccessButton
            plan="monthly"
            label={`Start ${planName}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
          />
        }
      />

      <PricingTierCard
        eyebrow={`${planName} Annual`}
        priceLabel={`$${annualPrice.toFixed(2)}`}
        cadence="/year"
        note={annualNote}
        items={annualItems}
        action={
          <AllAccessButton
            plan="annual"
            label="Start the annual plan"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
          />
        }
        highlight
        ribbon="Best value"
      />
    </section>
  );
}