import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Cake, Backpack, Moon, Baby } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { MIN_OCCASION_BOOKS, OCCASIONS, occasionPath } from "@/lib/occasions";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";

const ICONS = { birthday: Cake, "first-day-of-school": Backpack, bedtime: Moon, "new-sibling": Baby };

// Shop by occasion. Counts come from the books' own occasion tags, and a tile
// with no tagged book is hidden rather than linking to an empty shelf.
export default function OccasionRow() {
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows = (await base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500).catch(() => [])) || [];
      const books = withoutArchivedDuplicates(rows);
      const tally = {};
      books.forEach((book) => (book.occasions || []).forEach((key) => {
        tally[key] = (tally[key] || 0) + 1;
      }));
      if (!cancelled) setCounts(tally);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // A shelf opens only once it holds a real handful of stories — never a tile
  // that leads to one or two books.
  const tiles = counts
    ? OCCASIONS.filter((occasion) => (counts[occasion.key] || 0) >= MIN_OCCASION_BOOKS)
    : [];
  if (!tiles.length) return null;

  return (
    <section className="container-pad mx-auto max-w-pad pb-10">
      <h2 className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">Shop by occasion</h2>
      <p className="mt-1 text-muted-foreground">Stories for the days that matter, picked from the books that name them.</p>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {tiles.map((occasion) => {
          const Icon = ICONS[occasion.key] || Cake;
          return (
            <Link
              key={occasion.key}
              to={occasionPath(occasion.key)}
              className="group flex min-h-[132px] flex-col justify-between rounded-2xl border border-border bg-card p-4 soft-shadow transition-colors hover:border-primary/40"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <span>
                <span className="mt-3 block font-bold text-foreground">{occasion.label}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{occasion.blurb}</span>
                <span className="mt-1 block text-xs font-semibold text-primary">
                  {counts[occasion.key]} {counts[occasion.key] === 1 ? "book" : "books"}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}