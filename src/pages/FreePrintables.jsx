import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, Printer } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LoadError from "@/components/shared/LoadError";
import FreePrintableCard from "@/components/printables/FreePrintableCard";
import FreePrintablesFilters from "@/components/printables/FreePrintablesFilters";
import { matchesAgeBand, matchesPrintableSkill } from "@/lib/printableFilters";
import { loadPrintableCovers } from "@/lib/printableCovers";
import { loadShelfBooks, shelfCards } from "@/lib/printableShelf";
import {
  FREE_PRINTABLE_COLUMNS,
  columnForPrintable,
  columnIdFromCategory,
} from "@/lib/freePrintableColumns";
import { hasText } from "@/lib/homeUtils";

// Every free printable PDF in one clean gallery: each sheet on its own parchment
// card, opening its full-size page. Filtered by the sheet's own category and the
// site's age bands.
export default function FreePrintables() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [params, setParams] = useSearchParams();
  // Every shelf file, before the one-card-per-book choice. A skill link has to
  // see the coloring file even when that book also has a guide.
  const [rows, setRows] = useState([]);
  // Each sheet's own picture, or its book's cover when it has none.
  const [covers, setCovers] = useState(new Map());
  // The published book behind each card, for the card's link to its book page.
  const [books, setBooks] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // A link from the old printables catalogue carries its filters across.
  const [activeColumn, setActiveColumn] = useState(
    () => columnIdFromCategory(new URLSearchParams(window.location.search).get("category"))
  );
  const [activeAge, setActiveAge] = useState(
    () => new URLSearchParams(window.location.search).get("age") || ""
  );
  const [reloadKey, setReloadKey] = useState(0);
  // Newest is the default order; Popular is the same set sorted by downloads.
  const [sort, setSort] = useState("newest");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    (async () => {
      try {
        // Only the files flagged for the shelf, read to the last page, and then
        // one card per book: its Parents and Teachers Guide, else its Worksheets
        // and Answer Key, else the single flagged file. A sheet with no book is a
        // card of its own.
        const loaded = [];
        let cursor;
        do {
          const page = await base44.entities.Printable.filter(
            { isPublished: true, show_on_printables_shelf: true },
            { sort: "sortOrder", limit: 200, ...(cursor ? { cursor } : {}) }
          );
          const pageRows = Array.isArray(page) ? page : page?.items || [];
          loaded.push(...pageRows);
          cursor = !Array.isArray(page) && page?.has_more ? page.next_cursor : null;
        } while (cursor && !cancelled);
        if (cancelled) return;
        const files = loaded.filter((r) => hasText(r.downloadUrl));
        setRows(files);
        setCovers(await loadPrintableCovers(files));
        if (cancelled) return;
        setBooks(await loadShelfBooks(files));
        if (cancelled) return;
        setLoading(false);
      } catch {
        if (cancelled) return;
        setRows([]);
        setFailed(true);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [reloadKey]);

  const activeSkill = params.get("skill") || "";
  // All is the eight subcolumns together. A chosen subcolumn keeps only that
  // category, one card per book. Complete books, classroom readers and anything
  // outside the eight columns are dropped before a card is chosen, so a story
  // PDF cannot stand in for a guide or a worksheet.
  const items = useMemo(() => {
    const allowed = rows.filter((item) => columnForPrintable(item));
    const pool = activeSkill ? allowed.filter((item) => matchesPrintableSkill(item, activeSkill)) : allowed;
    const columns = activeColumn
      ? FREE_PRINTABLE_COLUMNS.filter((column) => column.id === activeColumn)
      : FREE_PRINTABLE_COLUMNS;
    const seen = new Set();
    const cards = [];
    for (const column of columns) {
      const inColumn = pool.filter((item) => columnForPrintable(item)?.id === column.id);
      for (const item of shelfCards(inColumn)) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        cards.push(item);
      }
    }
    return cards;
  }, [rows, activeSkill, activeColumn]);

  const filtered = useMemo(() => {
    const rows = items.filter((item) => {
      if (activeAge && !matchesAgeBand(item, activeAge)) return false;
      return true;
    });
    if (sort === "popular") {
      return rows.slice().sort((a, b) => Number(b.download_count || 0) - Number(a.download_count || 0));
    }
    return rows
      .slice()
      .sort((a, b) => String(b.created_date || "").localeCompare(String(a.created_date || "")));
  }, [items, activeAge, sort]);

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Free Unpaid Printables for kids: coloring pages & activity sheets",
        description:
          "Every free printable PDF: coloring pages, activity sheets, activity packs, checklists and planners. Download any sheet straight away, no email needed.",
        path: "/free-unpaid-printables",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Free Unpaid Printables</span>
        </nav>

        <div className="flex items-center gap-3">
          <Printer className="w-8 h-8 text-accent" strokeWidth={2} />
          <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">Free Unpaid Printables</h1>
        </div>
        <p className="mt-2 text-muted-foreground max-w-2xl">
          Every free PDF in one place. Download any sheet straight away, no email needed.
        </p>

        <FreePrintablesFilters
          activeColumn={activeColumn}
          onColumnChange={setActiveColumn}
          activeAge={activeAge}
          onAgeChange={setActiveAge}
        />

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-64 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : failed ? (
          <LoadError noun="printables" onRetry={() => setReloadKey((k) => k + 1)} />
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <p className="text-muted-foreground mb-4">No printables match your filters.</p>
            <button
              type="button"
              onClick={() => {
                setActiveColumn("");
                setActiveAge("");
                if (params.get("skill")) {
                  const next = new URLSearchParams(params);
                  next.delete("skill");
                  setParams(next, { replace: true });
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {filtered.length} printable{filtered.length === 1 ? "" : "s"}
              </p>
              <div
                role="group"
                aria-label="Sort printables"
                className="flex gap-1 rounded-full border border-border bg-card p-1"
              >
                {[
                  { id: "newest", label: "Newest" },
                  { id: "popular", label: "Popular" },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSort(option.id)}
                    aria-pressed={sort === option.id}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                      sort === option.id
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground hover:bg-muted"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filtered.map((item) => (
                <FreePrintableCard
                  key={item.id}
                  item={item}
                  coverUrl={covers.get(item.id)}
                  book={books.get(item.related_book)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}