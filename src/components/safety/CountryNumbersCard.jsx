import React from "react";
import { Link } from "react-router-dom";
import { Phone, ArrowRight } from "lucide-react";

const telHref = (value) => `tel:${String(value || "").replace(/[^\d+]/g, "")}`;

// The numbers the visitor would actually dial, for the country they picked.
// Tapping one starts a call on a phone; on a desktop it simply reads clearly.
export default function CountryNumbersCard({ numbers = [], countryLabel = "" }) {
  return (
    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
      <div className="flex items-center gap-2">
        <Phone className="w-4 h-4 text-primary shrink-0" />
        <h3 className="font-bold text-foreground">
          Emergency numbers{countryLabel ? ` · ${countryLabel}` : ""}
        </h3>
      </div>

      {numbers.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Choose your country above to load its emergency numbers.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {numbers.map((number) => (
            <li key={number.key} className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted-foreground">{number.label}</span>
              <a
                href={telHref(number.value)}
                className="text-base font-extrabold text-primary hover:underline"
              >
                {number.value}
              </a>
            </li>
          ))}
        </ul>
      )}

      <Link
        to="/emergency-contacts"
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
      >
        Make your family contact sheet <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}