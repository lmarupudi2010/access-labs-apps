import React from "react";
import { Link } from "react-router-dom";

// The plain receipt shown after "Delete my data" runs: what went, what was
// kept and why. The counts come from the server, so the list is exactly what
// the account held at that moment rather than a promise about what it should.
export default function DeleteSummary({ summary }) {
  const deleted = summary?.deleted || [];
  const kept = summary?.kept || [];
  const files = summary?.files || {};
  const removedUploads = (files.storybooks || 0) + (files.recordings || 0) > 0;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-muted/40 p-4">
        <h3 className="text-sm font-bold text-foreground">What was deleted</h3>
        {deleted.length ? (
          <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
            {deleted.map((item) => (
              <li key={item.label} className="flex items-baseline justify-between gap-3">
                <span>{item.label}</span>
                <span className="font-semibold tabular-nums text-foreground">{item.count}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">There was nothing left to delete.</p>
        )}
        {removedUploads && (
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Everything you removed is gone from every page. The image and audio files behind your
            storybooks and recordings stay in the site&rsquo;s file storage, because the storage
            service does not let an app delete files.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4">
        <h3 className="text-sm font-bold text-foreground">What we kept</h3>
        {kept.length ? (
          <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
            {kept.map((item) => (
              <li key={item.label}>
                <span className="font-semibold text-foreground">{item.label}</span>{" "}
                <span className="tabular-nums">({item.count})</span>
                <span className="block text-xs">{item.reason}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No purchase or payment records were held on this account.</p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Your sign-in account is still open. To close it,{" "}
          <Link to="/contact" className="font-semibold text-primary underline">
            write to us
          </Link>{" "}
          from the address on the account.
        </p>
      </div>
    </div>
  );
}