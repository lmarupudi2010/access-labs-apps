import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Loader2, ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import ReadingLevelRow from "@/components/admin/reading/ReadingLevelRow";
import { LEVEL_BANDS } from "@/lib/readingLevels";

const BATCH = 12;

// Admin > Reading levels. One row per published book with the numbers the
// estimator read from its text, the level it landed on, and whether a person has
// reviewed it. "Estimate levels" walks the catalogue in batches so the work
// finishes even for a large library.
export default function AdminReadingLevels() {
  const { toast } = useToast();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const rows = await base44.entities.Book.filter({ isPublished: true }, "title", 500).catch(() => []);
    setBooks(Array.isArray(rows) ? rows : rows?.items || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const runEstimates = async () => {
    setRunning(true);
    setError("");
    const ids = books.map((b) => b.id);
    setProgress({ done: 0, total: ids.length });
    try {
      for (let i = 0; i < ids.length; i += BATCH) {
        const chunk = ids.slice(i, i + BATCH);
        await base44.functions.invoke("estimateReadingLevels", { bookIds: chunk });
        setProgress({ done: Math.min(ids.length, i + chunk.length), total: ids.length });
      }
      await load();
      toast({ title: "Levels estimated", description: "Every book now carries a level. Read them and mark any you change." });
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "The estimate run stopped.");
    } finally {
      setRunning(false);
    }
  };

  const missing = books.filter((b) => !Number(b.reading_level)).length;
  const reviewed = books.filter((b) => b.level_source === "reviewed").length;

  return (
    <div>
      <Link to="/Admin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
        <ArrowLeft className="h-4 w-4" /> Admin
      </Link>

      <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-foreground">Reading levels</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            The estimate reads each book's own page text: word count, average sentence length and the share of
            words that appear only once, plus how many words run past two syllables. Change any number and save
            to mark it reviewed.
          </p>
        </div>
        <button
          type="button"
          onClick={runEstimates}
          disabled={running || !books.length}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Estimate levels
        </button>
      </header>

      {running && progress.total > 0 && (
        <div className="mt-4 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-sm font-semibold text-foreground">
            <span>Estimating…</span>
            <span className="tabular-nums">
              {progress.done} / {progress.total}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}

      {error && <p className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">{error}</p>}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Published books" value={books.length} />
        <Stat label="Awaiting a level" value={missing} />
        <Stat label="Reviewed by you" value={reviewed} />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {LEVEL_BANDS.map((band) => (
          <span key={band.id} className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground/70">
            {band.name}: L{band.min}–{band.max}
          </span>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-card soft-shadow">
        <table className="w-full min-w-[860px] text-left">
          <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-bold">Book</th>
              <th className="px-4 py-3 font-bold">Words</th>
              <th className="px-4 py-3 font-bold">Avg sentence</th>
              <th className="px-4 py-3 font-bold">Unique words</th>
              <th className="px-4 py-3 font-bold">Level</th>
              <th className="px-4 py-3 font-bold">Source</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  Loading books…
                </td>
              </tr>
            ) : books.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  No published books yet.
                </td>
              </tr>
            ) : (
              books.map((book) => <ReadingLevelRow key={book.id} book={book} onSaved={load} />)
            )}
          </tbody>
        </table>
      </div>

      {books.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Bands shown to parents: {LEVEL_BANDS.map((b) => `${b.name} ${b.min}–${b.max}`).join(" · ")}
        </p>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-extrabold text-foreground tabular-nums">{value}</div>
    </div>
  );
}