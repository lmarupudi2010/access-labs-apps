import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BadgeCard from "@/components/progress/BadgeCard";

export default function Progress() {
  const { setting, loading } = useSiteSetting();
  const [finished, setFinished] = useState([]);
  const [books, setBooks] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [fin, allBooks] = await Promise.all([
          base44.entities.FinishedBook.list(),
          base44.entities.Book.list("-created_date", 100),
        ]);
        if (cancelled) return;
        setFinished(fin);
        setBooks(allBooks.filter((b) => b.isPublished));
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || dataLoading) return <PageLoader />;

  const bookMap = new Map(books.map((b) => [b.id, b]));
  const completed = finished
    .map((f) => ({ record: f, book: bookMap.get(f.bookId) }))
    .filter((x) => x.book)
    .sort(
      (a, b) =>
        new Date(b.record.finishedDate || b.record.created_date) -
        new Date(a.record.finishedDate || a.record.created_date)
    );

  const total = books.length;
  const done = completed.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-12">
        <header className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent/20 text-accent-foreground mb-4">
            <Award className="w-8 h-8" />
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-foreground">Reading Progress</h1>
          <p className="mt-2 text-muted-foreground max-w-xl mx-auto">
            Mark each story as finished to earn a digital badge. Watch your collection grow!
          </p>
        </header>

        <div className="max-w-2xl mx-auto mb-12">
          <div className="flex items-center justify-between mb-2 text-sm font-semibold text-foreground">
            <span>{done} of {total} stories completed</span>
            <span className="text-accent-foreground">{pct}%</span>
          </div>
          <div className="h-3 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-accent rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>

        {done === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center max-w-xl mx-auto">
            <BookOpen className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" strokeWidth={1.5} />
            <h2 className="text-xl font-bold text-foreground">No badges yet</h2>
            <p className="mt-1 text-muted-foreground">
              Open a book and tap "Mark as Finished" to earn your first badge.
            </p>
            <Link
              to="/Catalog/Books"
              className="mt-5 inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Browse books
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
            {completed.map(({ record, book }) => (
              <BadgeCard key={record.id} book={book} finishedDate={record.finishedDate || record.created_date} />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}