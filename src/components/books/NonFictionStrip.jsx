import React from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";

// The four non-fiction titles, shown whenever the reading shelf includes
// non-fiction, so a grown-up reader reaches them without scrolling the grid. Every cover,
// title and age comes from the book's own record; a title that is not published
// yet simply drops out of the row.
const FEATURED_SLUGS = [
  "life-of-positive-thinking-and-growth",
  "life-of-positive-thinking-and-growth-telugu",
  "train-your-brain",
  "complete-guide-for-health-and-fitness",
];

export default function NonFictionStrip({ books }) {
  const { t } = useSiteLanguage();
  const rows = FEATURED_SLUGS.map((slug) => books.find((book) => book.slug === slug)).filter(Boolean);
  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="non-fiction-strip" className="mb-6 rounded-2xl border border-border bg-card p-4 soft-shadow">
      <h2 id="non-fiction-strip" className="mb-3 text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
        {t("Non-Fiction")}
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((book) => (
          <li key={book.id}>
            <Link
              to={`/books/${book.slug || book.id}`}
              className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="h-16 w-12 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                {book.coverImageUrl ? (
                  <Image
                    src={book.coverImageUrl}
                    alt={`${book.title} cover`}
                    fittingType="fill"
                    className="h-full w-full"
                  />
                ) : null}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold leading-snug text-foreground">{book.title}</span>
                {book.ageRange ? (
                  <span className="mt-0.5 block text-xs text-muted-foreground">{book.ageRange}</span>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}