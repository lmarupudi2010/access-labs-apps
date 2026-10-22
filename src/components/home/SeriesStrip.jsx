import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Layers } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import SectionHeading from "@/components/home/SectionHeading";
import { hasText } from "@/lib/homeUtils";

// Series strip. Hidden while no Series records exist yet — no empty placeholder.
export default function SeriesStrip() {
  const [series, setSeries] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Only published titles count towards a series here: a series with no
      // published book yet is left out entirely rather than advertised empty.
      const [rows, published] = await Promise.all([
        base44.entities.Series.list("order", 12).catch(() => []),
        base44.entities.Book.filter({ isPublished: true }, null, 500).catch(() => []),
      ]);
      if (cancelled) return;
      const publishedIds = new Set((published || []).map((b) => b.id));
      setSeries(
        (rows || [])
          .map((s) => ({
            ...s,
            publishedCount: (Array.isArray(s.books) ? s.books : []).filter((id) => publishedIds.has(id)).length,
          }))
          .filter((s) => s.publishedCount > 0)
      );
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (series.length === 0) return null;

  return (
    <section className="container-pad mx-auto max-w-pad py-16 bg-secondary/30">
      <SectionHeading title="Series to grow with" viewAllLabel="All series" viewAllTo="/books" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {series.map((s) => {
          const count = s.publishedCount;
          const value = s.slug || s.name;
          return (
            <Link
              key={s.id}
              to={`/books?series=${encodeURIComponent(value)}`}
              className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-300"
            >
              <div className="h-40 bg-muted overflow-hidden">
                {hasText(s.cover_image) ? (
                  <Image
                    src={s.cover_image}
                    alt={`${s.name} preview`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    fittingType="fill"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-primary bg-gradient-to-br from-primary/10 via-accent/10 to-primary/5">
                    <Layers className="w-9 h-9" strokeWidth={1.5} />
                  </div>
                )}
              </div>
              <div className="p-5 flex flex-col flex-1">
                <h3 className="text-lg font-bold text-foreground leading-tight">{s.name}</h3>
                {hasText(s.description) && (
                  <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{s.description}</p>
                )}
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <BookOpen className="w-3.5 h-3.5" />
                  {count} {count === 1 ? "book" : "books"}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}