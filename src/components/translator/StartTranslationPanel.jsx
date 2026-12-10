import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronDown, Loader2, Search, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import RecordImage from "@/components/shared/RecordImage";

const SHOWN = 30;

// Start a translation from inside the studio: the published stories that have no
// translation in this language yet. Choosing one translates every page in place
// and opens it in the editor, ready for a human to read.
export default function StartTranslationPanel({ onStarted }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await base44.functions.invoke("translationStudio", {
        action: "candidates",
        language: "es",
      });
      setRows(res.data.candidates || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && rows.length === 0 && !loading) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const list = term
      ? rows.filter((row) => String(row.title || "").toLowerCase().includes(term))
      : rows;
    return list.slice(0, SHOWN);
  }, [rows, query]);

  const start = async (row) => {
    setBusy(row.id);
    try {
      const res = await base44.functions.invoke("translationStudio", {
        action: "start",
        bookId: row.id,
        language: "es",
      });
      toast({
        title: "Translation started",
        description: `${row.title} is translated page by page. Read it through before publishing.`,
      });
      setRows((prev) => prev.filter((entry) => entry.id !== row.id));
      onStarted?.(res.data.id);
    } catch (err) {
      toast({
        title: "Could not translate this story",
        description: err?.response?.data?.error || "Please try again.",
      });
    } finally {
      setBusy("");
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">Start a Spanish translation</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a published story that has no Spanish edition yet. Every page is translated in
            place, then you read it and publish it.
          </p>
        </div>
        <Button variant="outline" onClick={() => setOpen((value) => !value)}>
          <Sparkles className="mr-1 h-4 w-4" />
          {open ? "Hide the list" : "Choose a story"}
          <ChevronDown className={`ml-1 h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </Button>
      </div>

      {open && (
        <div className="mt-5">
          <label className="relative block">
            <span className="sr-only">Search published stories</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a story by title"
              className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading the shelf…
            </div>
          ) : visible.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {rows.length === 0
                ? "Every published story already has a Spanish translation."
                : "No story matches that search."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border">
              {visible.map((row) => (
                <li key={row.id} className="flex items-center gap-3 p-3">
                  <div className="h-12 w-9 shrink-0 overflow-hidden rounded border border-border bg-muted">
                    <RecordImage
                      src={row.coverImageUrl}
                      title={row.title}
                      kind="cover"
                      fit="contain"
                      icon={BookOpen}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-semibold text-foreground">{row.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {row.pageCount} pages{row.ageRange ? ` · ${row.ageRange}` : ""}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => start(row)} disabled={!!busy}>
                    {busy === row.id ? (
                      <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="mr-1 h-4 w-4" />
                    )}
                    Translate
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {!loading && rows.length > SHOWN && (
            <p className="mt-3 text-xs text-muted-foreground">
              Showing {SHOWN} of {rows.length} stories. Search to find a specific one.
            </p>
          )}
        </div>
      )}
    </section>
  );
}