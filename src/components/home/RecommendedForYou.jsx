import React, { useState, useEffect } from "react";
import { Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BookCard from "@/components/shared/BookCard";
import PrintableCard from "@/components/shared/PrintableCard";
import { getRecommendations } from "@/lib/recommendations";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { withoutRestrictedBooks } from "@/lib/restrictedBooks";
import { columnForPrintable } from "@/lib/freePrintableColumns";

export default function RecommendedForYou() {
  const [pool, setPool] = useState({ books: [], printables: [], ready: false });
  const [recs, setRecs] = useState([]);

  // Fetch the full published catalog (not just featured) so theme-based
  // recommendations have enough items to match against.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [books, printables] = await Promise.all([
        base44.entities.Book.filter({ isPublished: true }, "sortOrder", 100).catch(() => []),
        base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 100).catch(() => []),
      ]);
      if (!cancelled) {
        setPool({
          books: withoutRestrictedBooks(withoutArchivedDuplicates(books)),
          printables: (Array.isArray(printables) ? printables : printables?.items || []).filter((item) =>
            columnForPrintable(item)
          ),
          ready: true,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!pool.ready) return;
    setRecs(getRecommendations(pool.books, pool.printables, 4));
  }, [pool]);

  // Refresh when the tab regains focus: the visitor may have viewed items in
  // another tab, changing their interest profile.
  useEffect(() => {
    if (!pool.ready) return;
    const onFocus = () => setRecs(getRecommendations(pool.books, pool.printables, 4));
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [pool]);

  if (recs.length === 0) return null;

  return (
    <section id="recommended" className="container-pad mx-auto max-w-pad py-20 scroll-mt-24">
      <div className="mb-10">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-accent-foreground bg-accent/15 px-3 py-1 rounded-full">
          <Sparkles className="w-4 h-4" /> Just for you
        </div>
        <h2 className="mt-3 text-3xl md:text-4xl font-extrabold text-foreground text-balance">
          More to Explore
        </h2>
        <p className="mt-2 text-muted-foreground">Picked from the themes you&rsquo;ve been exploring.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {recs.map(({ type, item }) =>
          type === "Book" ? (
            <BookCard key={`b-${item.id}`} book={item} />
          ) : (
            <PrintableCard key={`p-${item.id}`} item={item} />
          )
        )}
      </div>
    </section>
  );
}