import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Download, Eye } from "lucide-react";

// The free starter each band gets. Ages 3–8 get a free read-along and a free
// printable pack; ages 9–12 get a free printable pack and the free first-pages
// preview of a 9–12 title — never called a free read-along. My Safe Adults is
// listed once, underneath, as the extra every band gets.
export default function StarterList({ starters, extra, adminNote }) {
  const rows = starters || [];
  if (rows.length === 0 && !extra) return null;

  return (
    <ul className="mt-4 space-y-2 text-sm">
      {rows.map((starter) => (
        <li key={starter.band} className="rounded-xl border border-border bg-background/70 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-primary">{starter.label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{starter.summary}</p>
          <div className="mt-1 flex flex-col gap-1 text-foreground/85">
            {starter.book && (
              <Link
                to={starter.book.path}
                className="inline-flex items-center gap-1.5 font-semibold hover:text-primary"
              >
                <BookOpen className="h-3.5 w-3.5 text-primary" /> {starter.book.title} (free read-along)
              </Link>
            )}
            {starter.printable &&
              (starter.printable.url ? (
                <a
                  href={starter.printable.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold hover:text-primary"
                >
                  <Download className="h-3.5 w-3.5 text-primary" /> {starter.printable.title} (free
                  printable pack)
                </a>
              ) : (
                <Link
                  to={starter.printable.path}
                  className="inline-flex items-center gap-1.5 font-semibold hover:text-primary"
                >
                  <Download className="h-3.5 w-3.5 text-primary" /> {starter.printable.title} (free
                  printable pack)
                </Link>
              ))}
            {starter.preview && (
              <Link
                to={starter.preview.path}
                className="inline-flex items-center gap-1.5 font-semibold hover:text-primary"
              >
                <Eye className="h-3.5 w-3.5 text-primary" /> Read the first pages free —{" "}
                {starter.preview.title}
              </Link>
            )}
            {!starter.book && !starter.preview && !starter.printable && (
              <span className="text-muted-foreground">
                This band&rsquo;s free starter is being confirmed.{adminNote}
              </span>
            )}
          </div>
        </li>
      ))}
      {extra && (
        <li className="rounded-xl border border-dashed border-border bg-background/50 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Included with every band
          </p>
          <div className="mt-1">
            {extra.url ? (
              <a
                href={extra.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-foreground/85 hover:text-primary"
              >
                <Download className="h-3.5 w-3.5 text-primary" /> {extra.title} (free PDF)
              </a>
            ) : (
              <Link
                to={extra.path}
                className="inline-flex items-center gap-1.5 font-semibold text-foreground/85 hover:text-primary"
              >
                <Download className="h-3.5 w-3.5 text-primary" /> {extra.title} (free PDF)
              </Link>
            )}
          </div>
        </li>
      )}
    </ul>
  );
}