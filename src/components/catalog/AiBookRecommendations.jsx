import React, { useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { BookCard } from "@/components/catalog/CatalogCards";

// AI-driven recommendation strip for the Books catalog.
// Appears only when the parent has selected at least one value filter
// (theme / age group / reading level), and surfaces up to 3 LLM-curated picks
// from the currently filtered catalog with a warm, parent-facing reason each.
export default function AiBookRecommendations({ selectedValues, books }) {
  const themes = selectedValues?.theme || [];
  const ageRange = selectedValues?.ageRange || [];
  const readingLevel = selectedValues?.readingLevel || [];
  const hasFilters = themes.length > 0 || ageRange.length > 0 || readingLevel.length > 0;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const filterKey = useMemo(
    () => [themes.join(","), ageRange.join(","), readingLevel.join(",")].join("|"),
    [themes, ageRange, readingLevel]
  );

  useEffect(() => {
    if (!hasFilters || !books || books.length === 0) {
      setData(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await base44.functions.invoke("recommendBooks", {
          themes,
          ageRange,
          readingLevel,
          books: books.map((b) => ({
            id: b.id,
            title: b.title,
            description: b.description,
            themes: b.themes,
            ageRange: b.ageRange,
            readingLevel: b.readingLevel,
          })),
        });
        if (!cancelled) {
          setData(res.data);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setData(null);
          setLoading(false);
        }
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [filterKey, hasFilters, books]);

  if (!hasFilters) return null;

  const recBooks = (data?.recommendations || [])
    .map((r) => {
      const book = books.find((b) => b.id === r.bookId);
      return book ? { book, reason: r.reason } : null;
    })
    .filter(Boolean);

  return (
    <section className="mb-8 rounded-2xl border border-accent/30 bg-accent/5 p-5 soft-shadow">
      <div className="flex items-center gap-2 mb-1">
        <Sparkles className="w-5 h-5 text-accent" />
        <h2 className="text-lg font-bold text-foreground">AI Picks for Your Family</h2>
      </div>

      {loading && !data ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-64 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : recBooks.length === 0 ? null : (
        <>
          {data?.intro && (
            <p className="text-sm text-muted-foreground mt-1 mb-4 max-w-2xl">{data.intro}</p>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {recBooks.map(({ book, reason }) => (
              <div key={book.id} className="flex flex-col gap-3">
                <BookCard book={book} />
                {reason && (
                  <p className="text-sm text-foreground/80 italic border-l-2 border-accent/50 pl-3">
                    {reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}