import React from "react";
import { Link } from "react-router-dom";

// English / Español on a book page. It only exists for a book with a Spanish
// edition, and it never replaces the English address: English stays at
// /books/<slug>, Spanish is served at /es/<slug>.
export default function BookLanguageSwitch({ slug, language = "en" }) {
  if (!slug) return null;
  const options = [
    { code: "en", label: "English", to: `/books/${slug}` },
    { code: "es", label: "Español", to: `/es/${slug}` },
  ];
  return (
    <div
      className="inline-flex items-center rounded-full border border-border bg-card p-0.5"
      aria-label="Book language"
    >
      {options.map((o) => {
        const active = language === o.code;
        return active ? (
          <span
            key={o.code}
            aria-current="true"
            className="px-3 py-1.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold"
          >
            {o.label}
          </span>
        ) : (
          <Link
            key={o.code}
            to={o.to}
            className="px-3 py-1.5 rounded-full text-sm font-semibold text-foreground/70 hover:text-foreground"
          >
            {o.label}
          </Link>
        );
      })}
    </div>
  );
}