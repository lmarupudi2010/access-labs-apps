import React from "react";
import { Link } from "react-router-dom";
import { hasText } from "@/lib/homeUtils";
import { appIsOpen } from "@/lib/appPricing";

// The questions a parent asks before paying for an app: who it is for, how young
// a child can be, what the app keeps about the family, and how to cancel. Each
// line is shown only when the record holds it, so nothing about an app is ever
// invented here. The wellness line is switched on per app.
export const WELLNESS_NOTE =
  "General wellness information for families, not medical advice. Talk to your doctor or a registered dietitian about specific needs.";

export default function AppFactsPanel({ app }) {
  const open = appIsOpen(app);
  const about = [
    { label: "Who it is for", value: app?.audience },
    {
      label: "Youngest age",
      value: Number(app?.minAge) > 0 ? `Ages ${Number(app.minAge)} and up` : "",
    },
  ].filter((row) => hasText(row.value));

  const data = [
    { label: "What it keeps", value: app?.dataKept },
    { label: "Who can see it", value: app?.dataVisible },
    { label: "Deleting it", value: app?.dataDelete },
  ].filter((row) => hasText(row.value));

  const showWellness = app?.wellnessDisclaimer === true;
  if (about.length === 0 && data.length === 0 && !showWellness && !open) return null;

  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-5 md:p-6">
      {about.length > 0 && (
        <dl className="grid gap-3 sm:grid-cols-2">
          {about.map((row) => (
            <div key={row.label}>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                {row.label}
              </dt>
              <dd className="mt-1 text-sm text-foreground">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {data.length > 0 && (
        <div className={about.length > 0 ? "mt-5 border-t border-border pt-5" : ""}>
          <h2 className="font-display text-lg font-extrabold text-foreground">
            {/* An app that has not launched yet: these lines describe what it
                will keep once it opens, not anything held today. */}
            Your family&rsquo;s data
            {open ? "" : ` — when ${app?.name || "this app"} launches`}
          </h2>
          {!open && (
            <p className="mt-1 text-xs text-muted-foreground">
              {app?.name || "This app"} is not open yet, so nothing here is being collected today.
            </p>
          )}
          <ul className="mt-3 space-y-2">
            {data.map((row) => (
              <li key={row.label} className="text-sm text-foreground">
                <span className="font-semibold">{row.label}: </span>
                {row.value}
              </li>
            ))}
          </ul>
          <Link to="/privacy" className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
            Read the Privacy Policy
          </Link>
        </div>
      )}

      {open && (
        <p className="mt-5 border-t border-border pt-5 text-sm text-foreground">
          <span className="font-semibold">Cancel any time</span>
          {hasText(app?.cancelHow) ? ` — ${app.cancelHow}` : ""}.{" "}
          <Link to="/refund" className="font-semibold text-primary hover:underline">
            Read the Refund Policy
          </Link>
        </p>
      )}

      {showWellness && (
        <p className="mt-5 border-t border-border pt-5 text-sm text-muted-foreground">
          {WELLNESS_NOTE}
        </p>
      )}
    </section>
  );
}