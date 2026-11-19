import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { statusBadgeClass } from "@/lib/productionStages";

const COLUMNS = [
  { key: "title", label: "Title", sortable: true },
  { key: "series", label: "Series", sortable: true },
  { key: "status", label: "Status", sortable: true },
  { key: "drive_folder", label: "Drive Folder", sortable: false },
  { key: "page_count", label: "Pages", sortable: true },
  { key: "cover_version", label: "Cover", sortable: false },
  { key: "interior_version", label: "Interior", sortable: false },
  { key: "audio_version", label: "Audio", sortable: false },
  { key: "timing_version", label: "Timing", sortable: false },
  { key: "qa_version", label: "QA", sortable: false },
  { key: "version_match", label: "Match", sortable: true },
  { key: "open_high_issues", label: "High", sortable: true },
  { key: "open_total_issues", label: "Total", sortable: true },
  { key: "blocking_issues", label: "Blocking", sortable: true },
  { key: "approval_ready", label: "Ready", sortable: true },
];

const PAGE_SIZE = 10;

function StatusChip({ status }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${statusBadgeClass(status || "Draft")}`}>
      {status || "Draft"}
    </span>
  );
}

function VersionChip({ value }) {
  const v = String(value || "").trim();
  if (!v || v === "null") return <span className="text-muted-foreground/40">—</span>;
  const hasV = v.toLowerCase().startsWith("v");
  return <span className="text-xs font-mono">{hasV ? v : `v${v}`}</span>;
}

export default function ProductionTable({ books }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("title");
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = books;
    if (q) {
      list = list.filter((b) =>
        [b.title, b.series, b.status, b.drive_folder, b.book_id].some((f) =>
          String(f || "").toLowerCase().includes(q)
        )
      );
    }
    return [...list].sort((a, b) => {
      let av = a[sortKey];
      let bv = b[sortKey];
      if (typeof av === "boolean") av = av ? 1 : 0;
      if (typeof bv === "boolean") bv = bv ? 1 : 0;
      const cmp = (av ?? "") < (bv ?? "") ? -1 : (av ?? "") > (bv ?? "") ? 1 : 0;
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [books, search, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const shown = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(0);
  };

  return (
    <div className="rounded-2xl border border-border bg-card soft-shadow overflow-hidden">
      <div className="p-4 border-b border-border">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search title, series, status, folder…"
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-border text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 border-b border-border">
              {COLUMNS.map((c) => (
                <th key={c.key} className="px-3 py-2.5 text-left font-semibold text-muted-foreground whitespace-nowrap">
                  {c.sortable ? (
                    <button onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 hover:text-foreground">
                      {c.label}
                      {sortKey === c.key &&
                        (sortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="px-3 py-8 text-center text-muted-foreground">
                  No books found.
                </td>
              </tr>
            ) : (
              shown.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => navigate(`/admin/production/${b.id}`)}
                  className="border-b border-border hover:bg-muted/30 cursor-pointer transition-colors"
                >
                  <td className="px-3 py-2.5 font-semibold text-foreground whitespace-nowrap">{b.title || "—"}</td>
                  <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">{b.series || "—"}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap"><StatusChip status={b.status} /></td>
                  <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap text-xs max-w-[160px] truncate">{b.drive_folder || "—"}</td>
                  <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">{b.page_count || 0}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap"><VersionChip value={b.cover_version} /></td>
                  <td className="px-3 py-2.5 whitespace-nowrap"><VersionChip value={b.interior_version} /></td>
                  <td className="px-3 py-2.5 whitespace-nowrap"><VersionChip value={b.audio_version} /></td>
                  <td className="px-3 py-2.5 whitespace-nowrap"><VersionChip value={b.timing_version} /></td>
                  <td className="px-3 py-2.5 whitespace-nowrap"><VersionChip value={b.qa_version} /></td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${b.version_match ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                      {b.version_match ? "✓" : "✗"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center whitespace-nowrap font-semibold text-foreground">{b.open_high_issues || 0}</td>
                  <td className="px-3 py-2.5 text-center whitespace-nowrap text-muted-foreground">{b.open_total_issues || 0}</td>
                  <td className="px-3 py-2.5 text-center whitespace-nowrap font-semibold text-foreground">{b.blocking_issues || 0}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${b.approval_ready ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground"}`}>
                      {b.approval_ready ? "Ready" : "Pending"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between p-4 border-t border-border">
          <span className="text-sm text-muted-foreground">
            Showing {shown.length} of {filtered.length}
          </span>
          <div className="flex gap-2">
            <button
              disabled={currentPage === 0}
              onClick={() => setPage((p) => p - 1)}
              className="p-2 rounded-lg border border-border disabled:opacity-40 hover:bg-muted"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-2 text-sm text-muted-foreground">
              {currentPage + 1} / {pageCount}
            </span>
            <button
              disabled={currentPage >= pageCount - 1}
              onClick={() => setPage((p) => p + 1)}
              className="p-2 rounded-lg border border-border disabled:opacity-40 hover:bg-muted"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}