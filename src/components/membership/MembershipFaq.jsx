import React from "react";
import { Link } from "react-router-dom";

// The membership questions, exported so the page can publish the same answers
// as FAQPage structured data.
export const MEMBERSHIP_FAQ = [
  {
    q: "Can I cancel any time?",
    a: "Yes. Open your account page and cancel in two clicks — no phone call, no form, no extra offers. If you cancel during the free trial you are not charged. If you cancel while paying, you keep access until the end of the period you have already paid for.",
  },
  {
    q: "What happens after the 7-day trial?",
    a: "Your card is charged the plan you chose — monthly or yearly — when the trial ends, and then renews at the same interval until you cancel. We email you three days before the trial ends so the charge is never a surprise.",
  },
  {
    q: "What about refunds?",
    a: "We do not give partial refunds. Cancel any time and you keep access until the end of the period you have paid for.",
    // The answer itself stays plain text so the FAQ schema above can publish it;
    // the refund policy link is rendered beside it.
    link: { to: "/refund", label: "Read the Refund Policy" },
  },
];

export default function MembershipFaq() {
  return (
    <section className="mt-16 max-w-3xl">
      <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
        Questions families ask
      </h2>
      <dl className="mt-6 space-y-4">
        {MEMBERSHIP_FAQ.map((item) => (
          <div key={item.q} className="rounded-2xl border border-border bg-card p-5">
            <dt className="font-bold text-foreground">{item.q}</dt>
            <dd className="mt-1.5 text-sm text-muted-foreground">
              {item.a}
              {item.link && (
                <>
                  {" "}
                  <Link to={item.link.to} className="font-semibold text-primary hover:underline">
                    {item.link.label}
                  </Link>
                  .
                </>
              )}
            </dd>
          </div>
        ))}
        <div className="rounded-2xl border border-border bg-card p-5">
          <dt className="font-bold text-foreground">Where do I manage it?</dt>
          <dd className="mt-1.5 text-sm text-muted-foreground">
            <Link to="/account" className="font-semibold text-primary hover:underline">
              Your account page
            </Link>{" "}
            shows your plan, your trial end date and every payment, and is where you cancel.
          </dd>
        </div>
      </dl>
    </section>
  );
}