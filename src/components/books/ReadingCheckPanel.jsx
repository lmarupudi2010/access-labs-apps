import React, { useEffect, useState } from "react";
import { Mic } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import ReadingCheckDialog from "@/components/readingcheck/ReadingCheckDialog";

// The reading check on a story's page. It is offered only to a signed-in family
// whose account can open this book, and only while the book has a page to read
// aloud: a guest, or a book with nothing to read, sees the page unchanged.
export default function ReadingCheckPanel({ book, className = "" }) {
  const { isAuthenticated } = useAuth();
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [latest, setLatest] = useState(null);

  useEffect(() => {
    if (!isAuthenticated || !book?.id) {
      setAvailable(false);
      return undefined;
    }
    let alive = true;
    base44.functions
      .invoke("readingCheck", { action: "available", bookId: book.id })
      .then((res) => {
        if (alive) setAvailable(Boolean(res?.data?.available));
      })
      .catch(() => {
        if (alive) setAvailable(false);
      });
    return () => {
      alive = false;
    };
  }, [isAuthenticated, book?.id]);

  if (!available) return null;

  return (
    <section className={`rounded-2xl border border-border bg-card p-6 soft-shadow ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-wide text-primary">Reading Check</p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-foreground">
            Read a page out loud
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your child reads one page aloud, taps any words they find tricky, then answers a few
            questions about the story. Their words per minute are saved to their reading record.
          </p>
          {latest && Number(latest.wpm) > 0 && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
              <Mic className="h-4 w-4" /> Last check: {Math.round(Number(latest.wpm))} words a minute
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-primary px-6 font-bold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Mic className="h-5 w-5" /> Start the reading check
        </button>
      </div>

      {open && (
        <ReadingCheckDialog
          book={book}
          onClose={() => setOpen(false)}
          onSaved={(result) => setLatest(result)}
        />
      )}
    </section>
  );
}