import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import StorybookCard from "@/components/storybook/StorybookCard";

// Library of imported narrated storybooks. RLS returns the caller's own private
// imports plus any admin catalog imports. Each card links to the read-along
// reader and shows resume progress.

export default function Storybooks() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const { user } = useAuth();
  const [books, setBooks] = useState([]);
  const [progress, setProgress] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await base44.entities.Storybook.list("-updated_date", 100);
        if (cancelled) return;
        setBooks(list || []);
        if (user?.id && list && list.length) {
          const prog = await base44.entities.ReadingProgress.filter({ userId: user.id });
          if (cancelled) return;
          const map = {};
          for (const p of prog || []) map[p.bookId] = p;
          setProgress(map);
        }
      } catch {
        if (!cancelled) setBooks([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (settingLoading || loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-6xl py-10">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold text-foreground">My Storybooks</h1>
            <p className="text-muted-foreground mt-1">
              Picture books you’ve imported, narrated page by page with a warm voice.
            </p>
          </div>
          <Link
            to="/AddStorybook"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-5 h-5" /> Add a storybook
          </Link>
        </header>

        {books.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 p-12 text-center">
            <BookOpen className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" strokeWidth={1.5} />
            <h2 className="text-xl font-bold text-foreground">No storybooks yet</h2>
            <p className="text-muted-foreground mt-2 max-w-md mx-auto">
              Import a picture book PDF from your device or Google Drive and we’ll
              narrate it page by page for bedtime reading.
            </p>
            <Link
              to="/AddStorybook"
              className="mt-5 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-5 h-5" /> Add your first storybook
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {books.map((b) => (
              <StorybookCard key={b.id} book={b} progress={progress[b.id]} />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}