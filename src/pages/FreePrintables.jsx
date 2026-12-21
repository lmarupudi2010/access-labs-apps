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
import { loadShelfBooks, titledShelfCards } from "@/lib/printableShelf";
import {
  columnForPrintable,
  columnIdFromCategory,
  FREE_PRINTABLE_COLUMNS,
} from "@/lib/freePrintableColumns";
import { downloadableIds } from "@/lib/protectedDownloads";
import { isFreePrintableItem, isPaidPrintableItem } from "@/lib/printTabs";
import PrintSectionTabs from "@/components/printables/PrintSectionTabs";

const SHELVES = {
  free: {
    id: "free-printables",
    title: "Free Printable Samples",
    seoTitle: "Free printable samples for kids: coloring pages & activity sheets",
    description: "Free samples to try: parent guides, single coloring pages, and Amazing Me printable packs. Open a sample straight away, no email needed.",
    // One line under the heading on the free shelf only: what a visitor can do
    // without signing in, and what the whole pack still needs.
    note: "Open first page prints a free sample with no account. Full printable packs are for members.",
    path: "/free-printables",
    empty: "No free samples match your filters.",
    keep: isFreePrintableItem,
  },
  paid: {
    id: "paid-printables",
    title: "Paid Printables",
    seoTitle: "Paid Printables for kids: coloring pages & activity sheets",
    description: "The rest of the printable shelf. Open a sheet to see its file.",
    path: "/paid-printables",
    empty: "No paid printables match your filters.",
    keep: isPaidPrintableItem,
  },
};

// Activity packs and story printables have their own tabs, so those chips are
// not repeated on the free and paid shelves.
const SHELF_COLUMNS = FREE_PRINTABLE_COLUMNS.filter((column) => column.id !== "activity-packs");

// Free Printables is five short guides from the shelf. Paid Printables is every
// other shelf card, including Draw Every Animal. Each card opens that printable's own page.
export default function FreePrintables({ tier = "free" }) {
  const shelf = SHELVES[tier] || SHELVES.free;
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
        // Every file flagged for the shelf, read to the last page. A parent guide,
        // the worksheets and the complete book each keep their own card.
        // Paid Colouring also needs the story colour pages that are published as
        // Coloring Pages but were never flagged for the shelf.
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
        if (tier === "paid") {
          let colorCursor;
          do {
            const page = await base44.entities.Printable.filter(
              { isPublished: true, category: "Coloring Pages" },
              { sort: "sortOrder", limit: 200, ...(colorCursor ? { cursor: colorCursor } : {}) }
            );
            const pageRows = Array.isArray(page) ? page : page?.items || [];
            loaded.push(...pageRows);
            colorCursor = !Array.isArray(page) && page?.has_more ? page.next_cursor : null;
          } while (colorCursor && !cancelled);
          if (cancelled) return;
        }
        const withFile = await downloadableIds("printable");
        const seen = new Set();
        const files = loaded.filter((r) => {
          const id = String(r.id);
          if (seen.has(id) || !withFile.has(id)) return false;
          seen.add(id);
          return true;
        });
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
  }, [reloadKey, tier]);

  const activeSkill = params.get("skill") || "";
  // All is the eight subcolumns together. A chosen subcolumn keeps only that
  // category. Complete books, classroom readers and anything outside the eight
  // columns are dropped, so a story PDF cannot stand in for a guide or a
  // worksheet. Every remaining file is a card. Two cards that share a title
  // are named with the book they belong to.
  const items = useMemo(() => {
    const allowed = rows.filter((item) => columnForPrintable(item) && shelf.keep(item));
    const pool = activeSkill ? allowed.filter((item) => matchesPrintableSkill(item, activeSkill)) : allowed;
    const inColumn = activeColumn
      ? pool.filter((item) => columnForPrintable(item)?.id === activeColumn)
      : pool;
    return titledShelfCards(inColumn, books);
  }, [rows, activeSkill, activeColumn, books, shelf]);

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
        title: shelf.seoTitle,
        description: shelf.description,
        path: shelf.path,
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">{shelf.title}</span>
        </nav>

        <div className="flex items-center gap-3">
          <Printer className="w-8 h-8 text-accent" strokeWidth={2} />
          <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">{shelf.title}</h1>
        </div>
        <p className="mt-2 text-muted-foreground max-w-2xl">
          {shelf.description}
        </p>
        {shelf.note && (
          <p className="mt-2 text-sm font-semibold text-primary">{shelf.note}</p>
        )}
        <PrintSectionTabs current={shelf.id} />

        <FreePrintablesFilters
          columns={SHELF_COLUMNS}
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
            <p className="text-muted-foreground mb-4">{shelf.empty}</p>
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