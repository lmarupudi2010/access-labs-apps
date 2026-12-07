import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Download, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import GapCounts from "@/components/admin/catalogHealth/GapCounts";
import GapBookTable from "@/components/admin/catalogHealth/GapBookTable";
import { GAP_CSV_COLUMNS, catalogGapRow, gapCounts, gapCsvRow } from "@/lib/catalogHealth";
import { downloadCsv, toCsv } from "@/lib/csv";

// Every published book, in pages of 500, so the counts cover the whole
// catalogue rather than the first page of it.
async function loadPublishedBooks() {
  const books = [];
  let cursor;
  for (let i = 0; i < 10; i += 1) {
    const page = await base44.entities.Book.filter(
      { isPublished: true },
      { limit: 500, sort: "title", cursor }
    );
    books.push(...(page.items || []));
    if (!page.has_more || !page.next_cursor) break;
    cursor = page.next_cursor;
  }
  return books;
}

export default function AdminCatalogHealth() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [bookType, setBookType] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const books = await loadPublishedBooks();
        if (!cancelled) setRows(books.map(catalogGapRow));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const types = useMemo(
    () => Array.from(new Set(rows.map((row) => row.bookType).filter(Boolean))).sort(),
    [rows]
  );

  const inView = useMemo(
    () => (bookType ? rows.filter((row) => row.bookType === bookType) : rows),
    [rows, bookType]
  );

  const counts = useMemo(() => gapCounts(inView), [inView]);

  const withGaps = useMemo(
    () => inView.filter((row) => row.missing > 0).sort((a, b) => b.missing - a.missing),
    [inView]
  );

  const exportCsv = () => {
    const csv = toCsv(inView.map(gapCsvRow), GAP_CSV_COLUMNS);
    downloadCsv(`catalog-health${bookType ? `-${bookType.toLowerCase()}` : ""}.csv`, csv);
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-6 py-16 text-center">
        <div className="mb-5 inline-flex h-16 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-foreground">Admins only</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This page is available to administrators.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <header>
        <h1 className="font-display text-3xl font-extrabold text-foreground">Catalog health</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Published books missing the fields the book pages and the reader rely on. Read only: each
          title is fixed on its own book record.
        </p>
      </header>

      {loading ? (
        <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Counting the catalogue…
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Book type
              <select
                value={bookType}
                onChange={(e) => setBookType(e.target.value)}
                className="h-10 rounded-lg border border-input bg-card px-3 text-sm font-medium normal-case tracking-normal text-foreground"
              >
                <option value="">All types</option>
                {types.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <Button
              variant="outline"
              className="h-10"
              onClick={exportCsv}
              disabled={inView.length === 0}
            >
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
          </div>

          <div className="mt-6">
            <GapCounts counts={counts} total={inView.length} />
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            {withGaps.length} of {inView.length} published books in this view have at least one gap.
          </p>

          <GapBookTable rows={withGaps} />
        </>
      )}
    </div>
  );
}