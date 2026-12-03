import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BookCover from "@/components/shared/BookCover";
import { readLocalProgress } from "@/lib/localProgress";

// The last three books opened on this device, with the page reached. The page
// number already lives in the device's reading progress (written by the reader
// itself), so nothing new is collected and a guest sees their own shelf too.
export default function ContinueReadingShelf({ className = "mt-10" }) {
  const [entries, setEntries] = useState([]);

  useEffect(() => {
    const local = readLocalProgress()
      .slice()
      .sort((a, b) => String(b.last_read_at || "").localeCompare(String(a.last_read_at || "")))
      .slice(0, 3);
    if (local.length === 0) return undefined;

    let cancelled = false;
    base44.entities.Book
      .filter({ id: { $in: local.map((row) => row.book_id) } })
      .then((rows) => {
        if (cancelled) return;
        const list = rows?.items || rows || [];
        const byId = new Map(list.map((book) => [book.id, book]));
        setEntries(
          local
            .map((row) => ({ row, book: byId.get(row.book_id) }))
            .filter((entry) => entry.book)
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (entries.length === 0) return null;

  return (
    <section className={`container-pad mx-auto max-w-pad ${className}`}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
          Continue reading
        </h2>
        <Link
          to="/my-library"
          className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
        >
          My library <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {entries.map(({ row, book }) => {
          const page = Math.max(1, Number(row.last_page) || 1);
          const total = Number(row.total_pages) || 0;
          return (
            <Link
              key={book.id}
              to={`/read-along/${book.id}`}
              className="group flex gap-3 rounded-2xl border border-border bg-card p-3 hover:border-primary/40 transition-colors"
            >
              <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                <BookCover record={book} title={book.title} alt={`Cover of ${book.title}`} />
              </div>
              <div className="min-w-0">
                <h3 className="line-clamp-2 text-sm font-bold leading-snug text-foreground group-hover:text-primary transition-colors">
                  {book.title}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {total > 0 ? `Page ${page} of ${total}` : `Page ${page}`}
                </p>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                  Keep reading <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}