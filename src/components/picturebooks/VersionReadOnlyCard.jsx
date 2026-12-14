import React from "react";
import { Lock, ExternalLink } from "lucide-react";
import { PICTURE_BOOK_FILES, formatWhen, shortValue } from "@/lib/pictureBooks";

// Version 1 as an editor sees it: every file is listed and openable, and
// nothing on the card can be changed. There is no field, no save and no delete.
export default function VersionReadOnlyCard({ version }) {
  const files = version?.files || {};

  return (
    <section className="rounded-2xl border border-border bg-muted/40 p-5 md:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-muted-foreground">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-lg font-extrabold text-foreground">Version 1 · Archive</h3>
          <p className="text-xs text-muted-foreground">
            Read-only. This edition is kept exactly as it was delivered.
          </p>
        </div>
        <span className="ml-auto rounded-full border border-border bg-card px-2.5 py-1 text-xs font-bold text-muted-foreground">
          Locked
        </span>
      </header>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        {PICTURE_BOOK_FILES.map(({ key, label }) => {
          const url = String(files[key] || "").trim();
          return (
            <div key={key} className="rounded-xl border border-border bg-card px-3 py-2.5">
              <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-sm">
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 break-all font-semibold text-primary hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {shortValue(url)}
                  </a>
                ) : (
                  <span className="text-muted-foreground">Not supplied</span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      <p className="mt-4 text-xs text-muted-foreground">
        Published {formatWhen(version?.published_at)} · Last updated {formatWhen(version?.updated_at)}
      </p>
    </section>
  );
}