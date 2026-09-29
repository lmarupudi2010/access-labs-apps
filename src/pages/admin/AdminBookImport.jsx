import React, { useRef, useState } from "react";
import { Upload, FileText, Check, AlertTriangle, Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { parseCsv, downloadCsv } from "@/lib/csv";

// Admin: bulk-import books from a CSV file. The file is parsed in the browser
// for the preview, then the raw text is sent to the bulkImportBooks function,
// which re-validates every row on the server before writing.
const TEMPLATE_COLUMNS = [
  { key: "title", label: "title" },
  { key: "author", label: "author" },
  { key: "description", label: "description" },
  { key: "themes", label: "themes" },
  { key: "theme_tags", label: "theme_tags" },
  { key: "ageRange", label: "age_range" },
  { key: "age_min", label: "age_min" },
  { key: "age_max", label: "age_max" },
  { key: "reading_time_minutes", label: "reading_time_minutes" },
  { key: "category", label: "category" },
  { key: "price", label: "price" },
  { key: "coverImageUrl", label: "cover_image_url" },
  { key: "amazon_url", label: "amazon_url" },
  { key: "isPublished", label: "isPublished" },
];

export default function AdminBookImport() {
  const fileRef = useRef(null);
  const [csvText, setCsvText] = useState("");
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const readFile = (file) => {
    if (!file) return;
    setError("");
    setResult(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const rows = parseCsv(text);
      if (!rows.length) {
        setError("That file looks empty.");
        return;
      }
      setCsvText(text);
      setFileName(file.name);
      setHeaders(rows[0]);
      setPreview(rows.slice(1, 6));
    };
    reader.onerror = () => setError("We couldn't read that file. Please try again.");
    reader.readAsText(file);
  };

  const runImport = async () => {
    if (!csvText) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const res = await base44.functions.invoke("bulkImportBooks", { csv: csvText });
      const data = res.data || {};
      if (data.error) {
        setError(
          data.error === "too_many_rows"
            ? `Please split the file — ${data.max} rows maximum per import.`
            : "That import didn't go through. Check the column names and try again."
        );
        if (data.skipped?.length) setResult({ created: 0, skipped: data.skipped });
        return;
      }
      setResult({ created: data.created, skipped: data.skipped || [] });
      setCsvText("");
      setPreview([]);
      setHeaders([]);
      setFileName("");
    } catch {
      setError("That import didn't go through. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl">
      <h1 className="text-2xl font-extrabold text-foreground mb-1">Import Books from CSV</h1>
      <p className="text-muted-foreground mb-8">
        Add many titles at once. The first row must be the column names; one book per row.
      </p>

      <div className="rounded-2xl bg-card border border-border p-6">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 transition-colors"
          >
            <Upload className="w-4 h-4" /> Choose CSV file
          </button>
          <button
            type="button"
            onClick={() => downloadCsv("book-import-template.csv", `${TEMPLATE_COLUMNS.map((c) => c.label).join(",")}\n`)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-muted font-semibold text-foreground hover:bg-muted/70 transition-colors"
          >
            <Download className="w-4 h-4" /> Download template
          </button>
          {fileName && (
            <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="w-4 h-4" /> {fileName}
            </span>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => readFile(e.target.files?.[0])}
        />

        <p className="mt-5 text-sm text-muted-foreground">
          Accepted columns: <span className="font-mono text-xs">{TEMPLATE_COLUMNS.map((c) => c.label).join(", ")}</span>.
          Only a title is required — everything else can be filled in later from the Books tab.
        </p>

        {headers.length > 0 && (
          <div className="mt-6 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-muted-foreground">
                <tr>
                  {headers.slice(0, 6).map((h) => (
                    <th key={h} className="px-4 py-2.5 font-semibold whitespace-nowrap">{h}</th>
                  ))}
                  {headers.length > 6 && <th className="px-4 py-2.5 font-semibold">…</th>}
                </tr>
              </thead>
              <tbody>
                {preview.map((row, i) => (
                  <tr key={i} className="border-t border-border">
                    {row.slice(0, 6).map((cell, j) => (
                      <td key={j} className="px-4 py-2.5 whitespace-nowrap text-foreground/80">{cell}</td>
                    ))}
                    {row.length > 6 && <td className="px-4 py-2.5 text-muted-foreground">…</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {headers.length > 0 && (
          <button
            type="button"
            onClick={runImport}
            disabled={busy}
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
          >
            <Upload className="w-4 h-4" /> {busy ? "Importing…" : "Import books"}
          </button>
        )}

        {error && (
          <p className="mt-4 inline-flex items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="w-4 h-4" /> {error}
          </p>
        )}

        {result && (
          <div className="mt-5 rounded-xl bg-primary/5 border border-primary/20 p-4">
            <p className="inline-flex items-center gap-2 font-semibold text-foreground">
              <Check className="w-4 h-4 text-primary" /> {result.created} book{result.created === 1 ? "" : "s"} imported
            </p>
            {result.skipped.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                {result.skipped.slice(0, 8).map((s, i) => (
                  <li key={i}>Row {s.row}: {s.reason}</li>
                ))}
                {result.skipped.length > 8 && <li>…and {result.skipped.length - 8} more</li>}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}