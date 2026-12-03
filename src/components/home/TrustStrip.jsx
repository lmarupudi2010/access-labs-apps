import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";

const POINTS = [
  "No ads in stories",
  "Child profiles keep only a nickname, avatar and age band",
  "A real person replies within 2 business days",
];

// A slim line under the hero: what a parent can count on, in three facts, with
// the whole strip linking to the privacy page that explains them.
export default function TrustStrip({ className = "mt-6" }) {
  return (
    <section className={`container-pad mx-auto max-w-pad ${className}`}>
      <Link
        to="/privacy"
        className="block rounded-2xl border border-border bg-secondary/40 px-4 py-3 transition-colors hover:border-primary/40"
      >
        <ul className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground/80 sm:text-sm">
          <li className="inline-flex items-center gap-1.5 text-primary">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">Our promise:</span>
          </li>
          {POINTS.map((point) => (
            <li key={point} className="inline-flex items-center gap-2">
              <span aria-hidden="true">·</span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </Link>
    </section>
  );
}