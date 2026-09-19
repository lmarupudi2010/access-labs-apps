import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, RotateCcw, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { getProgress } from "@/lib/readerProgress";

// Shown on the book detail page for signed-in readers who have saved progress.
// Offers Continue Reading (reopens at the last page) or Start from Beginning,
// plus the completion percentage. Hidden for guests and books never opened.
export default function ContinueReading({ bookId }) {
  const { isAuthenticated } = useAuth();
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated || !bookId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const p = await getProgress(bookId);
      if (!cancelled) setProgress(p);
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId, isAuthenticated]);

  if (!isAuthenticated || loading || !progress) return null;

  const pct = Math.max(0, Math.min(100, progress.completionPct || 0));
  const isDone = !!progress.completedAt;
  const lastPage = Math.max(1, progress.currentPage || 1);

  return (
    <div className="rounded-2xl border border-border bg-muted/40 p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-bold text-foreground flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-primary" /> Your reading progress
        </span>
        <span className="text-sm font-semibold text-accent-foreground">{pct}%</span>
      </div>
      <div className="h-2 rounded-full bg-background overflow-hidden mb-3">
        <div
          className="h-full bg-accent rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {isDone ? (
          <Link
            to={`/read-along/${bookId}?page=1`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            <RotateCcw className="w-4 h-4" /> Read Again
          </Link>
        ) : (
          <Link
            to={`/read-along/${bookId}?page=${lastPage}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            <BookOpen className="w-4 h-4" /> Continue Reading
          </Link>
        )}
        <Link
          to={`/read-along/${bookId}?page=1`}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-background text-foreground font-semibold hover:bg-background/70 transition-colors border border-border"
        >
          Start from Beginning
        </Link>
        {isDone && (
          <span className="inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-semibold text-primary">
            <CheckCircle2 className="w-4 h-4" /> Completed
          </span>
        )}
      </div>
    </div>
  );
}