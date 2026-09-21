import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Cloud, RefreshCw, Loader2, Download, AlertTriangle, FolderOpen } from "lucide-react";
import DriveSyncGroup from "@/components/admin/drive/DriveSyncGroup";
import { importDriveBook } from "@/lib/driveImport";

export default function AdminDriveSync() {
  const navigate = useNavigate();
  const [books, setBooks] = useState([]);
  const [groups, setGroups] = useState(null);
  const [uploadRoot, setUploadRoot] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [choices, setChoices] = useState({});
  const [committing, setCommitting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [results, setResults] = useState([]);

  const loadBooks = useCallback(async () => {
    try {
      const b = await base44.entities.Book.list("-created_date", 500);
      setBooks(b || []);
    } catch {
      setBooks([]);
    }
  }, []);
  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const scan = async () => {
    setScanning(true);
    setError("");
    setGroups(null);
    setResults([]);
    try {
      const res = await base44.functions.invoke("driveScan", {});
      const g = res.data?.groups || [];
      setGroups(g);
      setUploadRoot(!!res.data?.uploadRootFound);
      const init = {};
      g.forEach((gr) => {
        init[gr.key] = {
          selected: !gr.alreadyImported,
          bookId: gr.matchedBookId || "",
          reimport: false,
        };
      });
      setChoices(init);
    } catch (e) {
      setError(e?.message || "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  const setChoice = (key, patch) =>
    setChoices((c) => ({ ...c, [key]: { ...c[key], ...patch } }));

  const selected = (groups || []).filter((g) => choices[g.key]?.selected);

  const commit = async () => {
    setCommitting(true);
    setError("");
    setResults([]);
    const out = [];
    for (const g of selected) {
      const ch = choices[g.key];
      const createNew = ch.bookId === "";
      const bookId = createNew ? null : ch.bookId;
      setProgress({ label: g.title, cur: 0, total: 0 });
      try {
        const r = await importDriveBook({
          group: g,
          bookId,
          createNew,
          reimport: ch.reimport,
          onProgress: (c, t) => setProgress({ label: g.title, cur: c, total: t }),
        });
        out.push({ title: g.title, bookId: r.bookId, total: r.total });
      } catch (e) {
        out.push({ title: g.title, error: e?.message || "Import failed" });
      }
    }
    setResults(out);
    setCommitting(false);
    setProgress(null);
    const first = out.find((r) => r.bookId);
    if (first) navigate(`/Admin/PdfReview/${first.bookId}`);
  };

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto">
      <header className="mb-6 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Cloud className="w-6 h-6 text-primary" /> Sync from Google Drive
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Scan your Drive for interior + cover PDFs and import them through the same review pipeline.
          </p>
        </div>
        <button
          onClick={scan}
          disabled={scanning}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-60"
        >
          {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Scan Drive
        </button>
      </header>

      {error && (
        <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5" />
          {error}
        </div>
      )}

      {groups && groups.length === 0 && !error && (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <FolderOpen className="w-10 h-10 mx-auto text-muted-foreground/50" />
          <p className="mt-3 font-medium">No book folders found</p>
          <p className="text-sm text-muted-foreground mt-1">
            Organize each book in Drive as{" "}
            <code>/upload/&lt;book&gt;/04-print-pdf/interior.pdf</code> and{" "}
            <code>/02-cover/cover.pdf</code>, then scan again.
          </p>
        </div>
      )}

      {groups && groups.length > 0 && (
        <>
          <p className="text-xs text-muted-foreground mb-3">
            {groups.length} book folder{groups.length !== 1 ? "s" : ""} found
            {uploadRoot ? " (under your “upload” folder)" : ""}. Select what to import.
          </p>
          <div className="space-y-3">
            {groups.map((g) => (
              <DriveSyncGroup
                key={g.key}
                group={g}
                books={books}
                choice={choices[g.key]}
                onChange={(patch) => setChoice(g.key, patch)}
              />
            ))}
          </div>
          <div className="mt-5 flex items-center gap-3">
            <button
              onClick={commit}
              disabled={committing || selected.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-60"
            >
              {committing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Import {selected.length} selected
            </button>
            {progress && (
              <span className="text-sm text-muted-foreground">
                {progress.label}: {progress.total > 0 ? `${progress.cur}/${progress.total}` : "working…"}
              </span>
            )}
          </div>
        </>
      )}

      {results.length > 0 && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-4 space-y-2">
          <h2 className="font-bold text-sm">Import results</h2>
          {results.map((r, i) => (
            <div key={i} className="text-sm flex items-center justify-between gap-2">
              <span className="truncate">{r.title}</span>
              {r.error ? (
                <span className="text-destructive">{r.error}</span>
              ) : (
                <span className="text-emerald-600">{r.total} pages → review</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}