import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import StatusPill from "@/components/picturebooks/StatusPill";
import EditorGate from "@/components/picturebooks/EditorGate";
import { base44 } from "@/api/base44Client";
import { formatWhen } from "@/lib/pictureBooks";

// The publishing list: every picture-book title with its status, the version the
// site serves, its Version 1 / Version 2 counts and when it was last touched.
export default function AdminPictureBooks() {
  const [state, setState] = useState({
    loading: true,
    error: "",
    authorized: true,
    signedIn: true,
    titles: [],
    counts: null,
  });
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    const response = await base44.functions.invoke("getPictureBookAdminData", {});
    const data = response.data || {};
    setState({
      loading: false,
      error: "",
      authorized: data.authorized !== false,
      signedIn: data.signedIn !== false,
      titles: data.titles || [],
      counts: data.counts || null,
    });
  }, []);

  useEffect(() => {
    load().catch(() =>
      setState((current) => ({ ...current, loading: false, error: "The publishing list could not be loaded." }))
    );
  }, [load]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return state.titles;
    return state.titles.filter((title) =>
      [title.title, title.book_number, title.slug].some((value) =>
        String(value || "").toLowerCase().includes(needle)
      )
    );
  }, [state.titles, query]);

  if (state.loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" /> Loading titles…
      </div>
    );
  }

  if (!state.authorized) return <EditorGate signedIn={state.signedIn} />;

  return (
    <div className="p-6 md:p-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
            Picture Book Publishing
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Titles 012–020. Version 2 is what readers see; Version 1 is kept as the archive.
          </p>
        </div>
        <Link
          to="/picture-books"
          className="inline-flex items-center rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:border-primary"
        >
          View the reader
        </Link>
      </header>

      {state.counts ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            ["Titles", state.counts.titles],
            ["Version 2", state.counts.version2],
            ["Version 1", state.counts.version1],
            ["Published", state.counts.published],
            ["Ready", state.counts.ready],
            ["Draft", state.counts.draft],
          ].map(([label, value]) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold text-muted-foreground"
            >
              {label}
              <span className="text-sm text-foreground">{value ?? 0}</span>
            </span>
          ))}
        </div>
      ) : null}

      <div className="relative mt-6 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by title, number or slug"
          aria-label="Search picture-book titles"
          className="h-11 rounded-xl pl-10"
        />
      </div>

      {state.error ? (
        <p className="mt-6 rounded-xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">
          {state.error}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          {state.titles.length === 0
            ? "No picture-book titles have been registered yet."
            : "No title matches that search."}
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((title) => {
            const versions = title.versions || [];
            const v2 = versions.find((version) => Number(version.version_number) === 2);
            const v1 = versions.find((version) => Number(version.version_number) === 1);
            return (
              <li key={title.id}>
                <Link
                  to={`/admin/picture-books/${title.id}`}
                  className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary"
                >
                  <span className="rounded-lg bg-muted px-2.5 py-1.5 text-xs font-bold text-muted-foreground">
                    {title.book_number || "—"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base font-extrabold text-foreground">
                      {title.title || "Untitled"}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      /picture-books/{title.slug || ""}
                    </span>
                  </span>
                  <StatusPill status={title.status} />
                  <span className="text-xs font-semibold text-muted-foreground">
                    Serving v{title.current_version || 2}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    v2 {v2 ? "✓" : "—"} · v1 {v1 ? "✓" : "—"}
                  </span>
                  <span className="text-xs text-muted-foreground">{formatWhen(title.last_updated)}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}