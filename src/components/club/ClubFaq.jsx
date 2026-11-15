import React from "react";
import { Link } from "react-router-dom";
import { storiesShort } from "@/lib/catalogCounts";

// The questions families ask, built from the live story count so the answer and
// the page can never disagree. Exported as a function so the membership page can
// publish the very same questions as FAQPage structured data.
export function clubFaq(storyCount = null) {
  const label = storiesShort(storyCount);
  const all = label && Number(storyCount) > 0 ? `All ${label}` : "Every original story";
  return [
    {
      q: "What's included?",
      a: `${all} as a Read for Me edition, read aloud with word-by-word highlighting, plus a new printable every month. We don't sell personal data or show ads in our stories.`,
    },
    {
      q: "Can I cancel any time?",
      a: "Yes. Reply to your payment receipt and we'll stop the renewal straight away — you keep access until the end of the period you've already paid for.",
    },
    {
      q: "What can we read it on?",
      a: "Phone, tablet or computer — anything with a browser.",
    },
    {
      q: "Can the whole family use it?",
      a: "Yes, on up to 3 devices in your household.",
    },
  ];
}

export default function ClubFaq({ storyCount = null }) {
  const items = clubFaq(storyCount);
  return (
    <section className="mt-12 max-w-3xl">
      <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
        Questions families ask
      </h2>
      <dl className="mt-6 space-y-5">
        {items.map((item) => (
          <div key={item.q} className="rounded-2xl border border-border bg-card p-5">
            <dt className="font-bold text-foreground">{item.q}</dt>
            <dd className="mt-1.5 text-sm text-muted-foreground">{item.a}</dd>
          </div>
        ))}
        <div className="rounded-2xl border border-border bg-card p-5">
          <dt className="font-bold text-foreground">What about refunds?</dt>
          <dd className="mt-1.5 text-sm text-muted-foreground">
            We do not give partial refunds. Cancel any time and you keep access until the end of the
            period you have paid for.{" "}
            <Link to="/refund" className="font-semibold text-primary hover:underline">
              Read the Refund Policy
            </Link>
            .
          </dd>
        </div>
      </dl>
    </section>
  );
}