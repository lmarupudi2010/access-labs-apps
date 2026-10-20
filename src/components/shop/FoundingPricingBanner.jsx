import React from "react";

// The Shop's founding note. The prices and the subscriber cap come from the same site settings
// the checkout charges from, so the promise and the amount charged cannot drift apart.
// Setting the cap to 0 ends the offer and hides this note.
export default function FoundingPricingBanner({ setting }) {
  const limit = Number(setting?.foundingPriceLimit) || 0;
  const money = (value) => (Number.isFinite(value) ? `$${Number(value).toFixed(2)}` : null);
  const allAccess = money(setting?.foundingPriceAllAccess);
  const familyClub = money(setting?.foundingPriceFamilyClub);

  if (limit <= 0 || (!allAccess && !familyClub)) return null;

  const prices = [
    allAccess ? `${allAccess}/month for All Access Books` : null,
    familyClub ? `${familyClub}/month for Family Club` : null,
  ].filter(Boolean);

  return (
    <div className="rounded-2xl border border-accent/40 bg-accent/10 px-5 py-4 md:px-6">
      <p className="text-sm md:text-base text-foreground leading-relaxed text-balance">
        <span className="font-bold">Founding families:</span> our first {limit} subscribers lock
        founding pricing — {prices.join(", ")} — for as long as they stay subscribed.
      </p>
    </div>
  );
}