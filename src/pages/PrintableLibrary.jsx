import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import PrintableLibraryCard from "@/components/printables/PrintableLibraryCard";
import PrintableLibraryCategories from "@/components/printables/PrintableLibraryCategories";
import {
  ALL,
  categoryOptions,
  coloringEntry,
  matchesCategory,
  safetyEntry,
} from "@/lib/printableLibrary";

// One shelf for parents: every published family safety sheet and every coloring
// book, side by side, filtered by category. The safety sheets come from the
// SafetyPrintable records (their own categories); the coloring books are the
// published Book records whose category or bookType is Coloring Book.
export default function PrintableLibrary() {
  const { setting, loading } = useSiteSetting();
  const [entries, setEntries] = useState(null);
  const [category, setCategory] = useState(ALL);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      base44.entities.SafetyPrintable.filter(
        { status: "published" },
        { sort: "-created_date", limit: 200 }
      ),
      base44.entities.Book.filter(
        {
          isPublished: true,
          $or: [{ category: "Coloring Book" }, { bookType: "Coloring Book" }],
        },
        { sort: "title", limit: 200 }
      ),
    ])
      .then(([sheets, books]) => {
        if (cancelled) return;
        const safety = (sheets.items || []).filter((record) => record.slug).map(safetyEntry);
        const coloring = (books.items || []).map(coloringEntry);
        setEntries([...safety, ...coloring]);
      })
      .catch(() => {
        if (!cancelled) setEntries([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const options = useMemo(() => categoryOptions(entries), [entries]);
  const visible = useMemo(
    () => (entries || []).filter((entry) => matchesCategory(entry, category)),
    [entries, category]
  );

  if (loading || entries === null) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Safety sheets and coloring books for parents",
        description:
          "Every family safety printable and coloring book in one place: emergency contact sheets, road and online safety, habit charts, and coloring books to print or color on screen.",
        path: "/printable-library",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <header className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <ShieldCheck className="h-3.5 w-3.5" /> For parents
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight text-foreground md:text-5xl">
            Safety sheets and coloring books
          </h1>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            Everything in one place: the family safety printables, free to print or fill in, and
            the coloring books, to color on the screen or print at home. Pick a category to narrow
            the shelf.
          </p>
        </header>

        <div className="mt-8">
          <PrintableLibraryCategories options={options} value={category} onChange={setCategory} />
        </div>

        <p className="mt-3 text-sm text-muted-foreground">
          Showing {visible.length} of {entries.length}{" "}
          {entries.length === 1 ? "item" : "items"}
        </p>

        {visible.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <FileText className="mx-auto mb-3 h-9 w-9 text-muted-foreground/40" strokeWidth={1.5} />
            <h2 className="font-bold text-foreground">
              {entries.length === 0 ? "Nothing published yet" : "Nothing in this category yet"}
            </h2>
            <p className="mt-2 text-muted-foreground">
              {entries.length === 0
                ? "Safety printables and coloring books appear here as they are published."
                : "Try another category."}
            </p>
            {entries.length > 0 && category !== ALL ? (
              <button
                type="button"
                onClick={() => setCategory(ALL)}
                className="mt-5 rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Show everything
              </button>
            ) : null}
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((entry) => (
              <PrintableLibraryCard key={`${entry.kind}-${entry.id}`} entry={entry} />
            ))}
          </div>
        )}

        <p className="mt-10 text-sm text-muted-foreground">
          Looking for something else?{" "}
          <Link to="/free-printables" className="font-semibold text-primary">
            Free printables
          </Link>{" "}
          ·{" "}
          <Link to="/paid-printables" className="font-semibold text-primary">
            Paid printables
          </Link>{" "}
          ·{" "}
          <Link to="/coloring-packs" className="font-semibold text-primary">
            Color on the screen
          </Link>
        </p>
      </div>
    </PageShell>
  );
}