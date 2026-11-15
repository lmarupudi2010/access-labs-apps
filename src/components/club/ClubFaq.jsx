import React from "react";
import { Link } from "react-router-dom";

// Exported so the membership page can publish the same questions as FAQPage
// structured data — one source for both the visible list and the schema.
export const CLUB_FAQ = [
  {
    q: "What's included?",
    a: "Every original story as a Read for Me edition, read aloud with word-by-word highlighting, plus a new printable every month. We don't sell personal data or show ads in our stories.",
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

export default function ClubFaq() {
  return (
    <section className="mt-12 max-w-3xl">
      <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
        Questions families ask
      </h2>
      <dl className="mt-6 space-y-5">
        {CLUB_FAQ.map((item) => (
          <div key={item.q} className="rounded-2xl border border-border bg-card p-5">
            <dt className="font-bold text-foreground">{item.q}</dt>
            <dd className="mt-1.5 text-sm text-muted-foreground">{item.a}</dd>
          </div>
        ))}
        <div className="rounded-2xl border border-border bg-card p-5">
          <dt className="font-bold text-foreground">What about refunds?</dt>
          <dd className="mt-1.5 text-sm text-muted-foreground">
            <Link to="/refund" className="font-semibold text-primary hover:underline">
              Read our refund policy
            </Link>{" "}
            — if the membership isn&rsquo;t right for your family, just ask.
          </dd>
        </div>
      </dl>
    </section>
  );
}