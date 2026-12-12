import React from "react";
import { Link } from "react-router-dom";
import { authorCreditName, authorProfile } from "@/lib/authors";

// One author's name. Links to that author's own profile page when the name is
// one of ours; otherwise it stays plain text, so a name is never sent to the
// wrong author's page.
export default function AuthorLink({ name, className = "" }) {
  const credit = authorCreditName(name);
  if (!credit) return null;
  const profile = authorProfile(credit);

  if (!profile) return <span className={className}>{credit}</span>;

  return (
    <Link
      to={profile.href}
      className={`underline decoration-dotted underline-offset-4 hover:text-primary hover:decoration-solid transition-colors ${className}`}
    >
      {credit}
    </Link>
  );
}