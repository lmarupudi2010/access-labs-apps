import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";

// The Parents and Teachers Guide a book carries. A guide pairs with books
// through its own related_books field, so this renders only on the pages of
// books that really have one — and shows nothing at all for the rest.
export default function BookGuideLinks({ bookId, className = "" }) {
  const [guides, setGuides] = useState([]);

  useEffect(() => {
    let cancelled = false;
    if (!bookId) return undefined;
    base44.entities.Guide.filter({ status: "published" }, "-created_date", 200)
      .then((rows) => {
        if (cancelled) return;
        const items = rows?.items || rows || [];
        setGuides(items.filter((g) => (g.related_books || []).includes(bookId)));
      })
      .catch(() => {
        if (!cancelled) setGuides([]);
      });
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  if (guides.length === 0) return null;

  return (
    <section className={`mt-8 rounded-2xl border border-border bg-secondary/40 p-5 ${className}`}>
      <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-foreground">
        <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
        Parents and Teachers Guide
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Written for the grown-up reading this book with a child.
      </p>
      <ul className="mt-3 space-y-2">
        {guides.map((guide) => (
          <li key={guide.id}>
            <Link
              to={`/guides/${guide.slug || guide.id}`}
              className="text-sm font-semibold text-primary hover:underline"
            >
              {guide.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}