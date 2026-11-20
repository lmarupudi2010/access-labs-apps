import React from "react";
import { Clock } from "lucide-react";

// A title that is announced but not yet on sale: what the editions are, and the
// promise that the buy links arrive on this page. Everything it prints comes
// from the book's own record.
export default function ComingSoonPanel({ book }) {
  const lines = String(book?.specs || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <section className="mt-6 max-w-3xl rounded-2xl border border-accent/50 bg-accent/10 p-5 sm:p-6">
      <p className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-foreground">
        <Clock className="h-4 w-4" aria-hidden="true" /> Coming soon on Amazon
      </p>
      <p className="mt-2 text-foreground/80">
        The paperback and Kindle editions are being prepared. This page will carry the Amazon
        links as soon as they are live.
      </p>
      {lines.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm text-foreground/80">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}