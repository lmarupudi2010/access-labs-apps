import React from "react";
import { Star, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

// The nudge a customer sees once they have the thing: after a purchase is
// confirmed, or after a free download. It only links to the item's own review
// section — the review itself is always written by the customer.
export default function RateInvite({ to, label = "Rate this", className = "" }) {
  const body = (
    <>
      <Star className="w-4 h-4" aria-hidden="true" />
      {label}
      <ArrowRight className="w-4 h-4" aria-hidden="true" />
    </>
  );
  const cls = `inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-accent transition-colors ${className}`;

  if (!to) {
    return (
      <a href="#reviews" className={cls}>
        {body}
      </a>
    );
  }
  return (
    <Link to={`${to}#reviews`} className={cls}>
      {body}
    </Link>
  );
}