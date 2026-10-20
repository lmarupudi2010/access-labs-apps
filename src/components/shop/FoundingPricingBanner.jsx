import React from "react";

// Static, honest founding-pricing note for the two subscription tiers. Deliberately no
// countdown, no "spots left" and no subscriber counter: the real offer and its
// 100-subscriber cap are handled where the plans are sold, not claimed here.
export default function FoundingPricingBanner() {
  return (
    <div className="rounded-2xl border border-accent/40 bg-accent/10 px-5 py-4 md:px-6">
      <p className="text-sm md:text-base text-foreground leading-relaxed text-balance">
        <span className="font-bold">Founding families:</span> our first 100 subscribers lock
        founding pricing — $9.99/month for All Access Books, $19.99/month for Family Club — for as
        long as they stay subscribed.
      </p>
    </div>
  );
}