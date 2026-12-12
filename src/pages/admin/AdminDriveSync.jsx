import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Cloud, RefreshCw, Loader2, Download, AlertTriangle, FolderOpen, BookOpen } from "lucide-react";
import DriveSyncGroup from "@/components/admin/drive/DriveSyncGroup";
import BatchPublishCard from "@/components/admin/drive/BatchPublishCard";
import { INTAKE_ROOT } from "@/lib/productionStages";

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
  const [storybookSyncing, setStorybookSyncing] = useState(false);
  const [storybookResults, setStorybookResults] = useState(null);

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
        const valid = gr.missingFolders.length === 0 && gr.missingFiles.length === 0 && gr.versionMatch;
        init[gr.key] = {
          selected: valid,
          bookId: gr.matchedBookId || "",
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

  const syncStorybooks = async () => {
    setStorybookSyncing(true);
    setError("");
    setStorybookResults(null);
    try {
      const res = await base44.functions.invoke("driveStorybookSync", {});
      setStorybookResults(res.data || res);
    } catch (e) {
      setError(e?.message || "Storybook sync failed");
    } finally {
      setStorybookSyncing(false);
    }
  };

  const commit = async () => {
    setCommitting(true);
    setError("");
    setResults([]);
    const out = [];
    for (const g of selected) {
      const ch = choices[g.key];
      setProgress({ label: g.titleId, cur: 0, total: 0 });
      try {
        const r = await base44.functions.invoke("ingestBookPackage", {
          bookId: ch.bookId || null,
          titleId: g.titleId,
          folders: g.folders,
        });
        out.push({
          title: g.titleId,
          bookId: r.data?.bookId,
          valid: r.data?.validation?.missingFiles.length === 0 && r.data?.validation?.versionMatch,
        });
      } catch (e) {
        out.push({ title: g.titleId, error: e?.response?.data?.error || e?.message || "Ingest failed" });
      }
    }
    setResults(out);
    setCommitting(false);
    setProgress(null);
    const first = out.find((r) => r.bookId);
    if (first) navigate(`/admin/production/${first.bookId}`);
  };

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <header className="mb-6 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Cloud className="w-6 h-6 text-primary" /> Intake from Google Drive
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Scan the <code>{INTAKE_ROOT}</code> folder for book packages (NNN_Title-Name with six numbered subfolders) and ingest them into the production tracker.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={syncStorybooks}
            disabled={storybookSyncing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent text-accent-foreground text-sm font-semibold disabled:opacity-60"
          >
            {storybookSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
            Sync Storybook PDFs
          </button>
          <button
            onClick={scan}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-60"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Scan Drive
          </button>
        </div>
      </header>

      <BatchPublishCard />

      {error && (
        <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5" />
          {error}
        </div>
      )}

      {groups && !uploadRoot && !error && (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <FolderOpen className="w-10 h-10 mx-auto text-muted-foreground/50" />
          <p className="mt-3 font-medium">No <code>{INTAKE_ROOT}</code> folder found</p>
          <p className="text-sm text-muted-foreground mt-1">
            Create a Drive folder named <code>{INTAKE_ROOT}</code>, add a <code>NNN_Title-Name/</code> folder per book with the six numbered subfolders, then scan again.
          </p>
        </div>
      )}

      {groups && groups.length === 0 && uploadRoot && !error && (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <FolderOpen className="w-10 h-10 mx-auto text-muted-foreground/50" />
          <p className="mt-3 font-medium">No book packages found</p>
          <p className="text-sm text-muted-foreground mt-1">
            Add <code>NNN_Title-Name/</code> folders with the six numbered subfolders under <code>{INTAKE_ROOT}</code>, then scan again.
          </p>
        </div>
      )}

      {groups && groups.length > 0 && (
        <>
          <p className="text-xs text-muted-foreground mb-3">
            {groups.length} book package{groups.length !== 1 ? "s" : ""} found. Valid packages are pre-selected; toggle any to ingest.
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
              Ingest {selected.length} selected
            </button>
            {progress && (
              <span className="text-sm text-muted-foreground">
                {progress.label}: working…
              </span>
            )}
          </div>
        </>
      )}

      {results.length > 0 && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-4 space-y-2">
          <h2 className="font-bold text-sm">Ingest results</h2>
          {results.map((r, i) => (
            <div key={i} className="text-sm flex items-center justify-between gap-2">
              <span className="truncate">{r.title}</span>
              {r.error ? (
                <span className="text-destructive">{r.error}</span>
              ) : (
                <span className={r.valid ? "text-emerald-600" : "text-amber-600"}>
                  {r.valid ? "Ingested → tracker" : "Ingested with issues → tracker"}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {storybookResults && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-4 space-y-3">
          <h2 className="font-bold text-sm flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-accent" /> Storybook sync results
          </h2>
          {storybookResults.status === 'no_folder' ? (
            <p className="text-sm text-muted-foreground">
              No <code>Storybook_PDFs_Upload</code> folder found in your Drive. Create one and add PDF files to auto-import them as catalog storybooks.
            </p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {storybookResults.imported?.length || 0} imported, {storybookResults.skipped?.length || 0} skipped, {storybookResults.total || 0} total PDFs.
              </p>
              {(storybookResults.imported || []).map((r, i) => (
                <div key={`imp-${i}`} className="text-sm flex items-center justify-between gap-2">
                  <span className="truncate">{r.title}</span>
                  <span className="text-emerald-600 whitespace-nowrap">
                    {r.pages} pages → <Link to={`/storybooks/${r.bookId}`} className="underline">view</Link>
                  </span>
                </div>
              ))}
              {(storybookResults.skipped || []).map((r, i) => (
                <div key={`skip-${i}`} className="text-sm flex items-center justify-between gap-2">
                  <span className="truncate text-muted-foreground">{r.name}</span>
                  <span className="text-amber-600 whitespace-nowrap">
                    {r.reason === 'already_imported' ? 'Already in catalog' : r.error || r.reason}
                  </span>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}