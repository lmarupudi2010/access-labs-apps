import React from "react";
import { Link } from "react-router-dom";
import { appCta } from "@/lib/appPricing";

// The one button an app offers, wherever it is shown: "Join the waitlist" on the
// app's own page until the app opens, or "Get Started" once it has opened and has
// a real sign-up link. Children replace the label, never the destination.
export default function AppCtaLink({ app, className, children }) {
  const cta = appCta(app);
  if (cta.external) {
    return (
      <a
        href={cta.href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {children || cta.label}
      </a>
    );
  }
  return (
    <Link to={cta.to} className={className}>
      {children || cta.label}
    </Link>
  );
}