import React from "react";
import { Link } from "react-router-dom";

// The one data-promise sentence, used wherever the site used to make an absolute
// claim. It says only what the Privacy Policy sets out, so a marketing page and
// the policy can never drift apart.
export default function DataPromise({ className = "", linkClassName = "" }) {
  return (
    <span className={className}>
      We don&rsquo;t sell personal data or show ads in our stories. See how we handle data in our{" "}
      <Link
        to="/privacy"
        className={
          linkClassName || "text-primary font-semibold underline underline-offset-2 hover:text-accent"
        }
      >
        Privacy Policy
      </Link>
      .
    </span>
  );
}