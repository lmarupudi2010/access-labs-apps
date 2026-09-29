import React, { useRef, useState } from "react";
import { FileUp, Loader2, Upload } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { parseCsv } from "@/lib/csv";

const TEXT_FIELDS = [
  "title",
  "author",
  "slug",
  "category",
  "themes",
  "ageRange",
  "readingLevel",
  "description",
  "short_description",
  "long_description",
  "amazon_url",
  "buyUrl",
  "coverImageUrl",
  "series",
  "isbn",
];
const NUMBER_FIELDS = ["price", "sortOrder", "series_number", "age_min", "age_max", "reading_time_minutes", "pageCount"];
const BOOLEAN_FIELDS = ["isFree", "isPublished"];
const CATEGORIES = ["Picture Book", "Chapter Book", "Guide", "Anthology"];

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);

// Bulk-import books from a CSV file. Rows are mapped to the Book schema,
// invalid rows are reported rather than silently written, and books are created
// in batches. Entity writes stay admin-only (enforced in the entity's rules),
// so a non-admin hitting this page cannot import anything.
export default function BookCsvImport({ onImported }) {
  const { toast } = useToast();
  const fileRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [parsed, setParsed] = useState([]);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");

  const handleText = (text) => {
    setError("");
    const records = parseCsv(text);
    setParsed(records);
    setRows(records.slice(0, 5));
  };

  const onFile = async (file) => {
    if (!file) return;
    if (!/(csv|txt)$/i.test(file.name) && file.type !== "text/csv") {
      setError("Please choose a .csv file.");
      return;
    }
    handleText(await file.text());
  };

  const buildBooks = () => {
    const invalid = [];
    const books = [];
    parsed.forEach((row, index) => {
      const title = String(row.title || "").trim();
      if (!title) {
        invalid.push(index + 2);
        return;
      }
      const book = { title, slug: String(row.slug || "").trim() || slugify(title) };
      for (const key of TEXT_FIELDS) {
        if (key === "title" || key === "slug") continue;
        const value = String(row[key] || "").trim();
        if (!value) continue;
        book[key] = key === "category" && !CATEGORIES.includes(value) ? "Picture Book" : value;
      }
      for (const key of NUMBER_FIELDS) {
        const value = String(row[key] || "").trim();
        if (value === "" || isNaN(Number(value))) continue;
        book[key] = Number(value);
      }
      for (const key of BOOLEAN_FIELDS) {
        const value = String(row[key] || "").trim().toLowerCase();
        if (value) book[key] = ["true", "yes", "1", "y"].includes(value);
      }
      if (book.isPublished === undefined) book.isPublished = true;
      books.push(book);
    });
    return { books, invalid };
  };

  const runImport = async () => {
    const { books, invalid } = buildBooks();
    if (books.length === 0) {
      setError("No rows with a title were found in the file.");
      return;
    }
    setImporting(true);
    setError("");
    try {
      let created = 0;
      for (let i = 0; i < books.length; i += 50) {
        const chunk = books.slice(i, i + 50);
        const result = await base44.entities.Book.bulkCreate(chunk);
        created += Array.isArray(result) ? result.length : chunk.length;
      }
      toast({
        title: `${created} book${created === 1 ? "" : "s"} imported`,
        description: invalid.length ? `${invalid.length} row(s) skipped — no title.` : "Refresh to see them in the list.",
      });
      if (onImported) onImported();
    } catch (e) {
      toast({ title: "Import failed", description: e.message, variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  return (
    <section className="max-w-4xl rounded-2xl bg-card border border-border soft-shadow p-6">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <FileUp className="w-5 h-5" />
        </span>
        <div>
          <h2 className="text-lg font-extrabold text-foreground">Bulk import books from CSV</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Header row required. Recognised columns:{" "}
            <span className="font-medium text-foreground">
              title, author, slug, category, themes, ageRange, description, coverImageUrl, price, amazon_url, series,
              series_number, isFree, isPublished
            </span>
            . A slug is generated from the title when the column is missing.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold cursor-pointer hover:bg-primary/90">
          <Upload className="w-4 h-4" /> Choose CSV file
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
        <span className="text-sm text-muted-foreground">or paste rows below (heading row first)</span>
      </div>

      <textarea
        rows={4}
        aria-label="Paste CSV rows"
        placeholder={"title,author,ageRange,amazon_url\nThe Brave Little Kite,Namu Marupudi,4-8,https://..."}
        onChange={(e) => handleText(e.target.value)}
        className="mt-3 w-full px-4 py-3 rounded-xl border border-border bg-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
      />

      {error && <p className="mt-2 text-sm text-destructive font-medium">{error}</p>}

      {parsed.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-semibold text-foreground">
            {parsed.length} row{parsed.length === 1 ? "" : "s"} detected — preview of the first {rows.length}:
          </p>
          <div className="mt-2 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  {Object.keys(rows[0] || {}).map((key) => (
                    <th key={key} className="text-left font-semibold px-3 py-2 whitespace-nowrap">
                      {key}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i} className="border-t border-border">
                    {Object.keys(rows[0] || {}).map((key) => (
                      <td key={key} className="px-3 py-2 whitespace-nowrap text-foreground/80">
                        {String(row[key] || "").slice(0, 40) || "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            onClick={runImport}
            disabled={importing}
            className="mt-4 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-accent text-accent-foreground font-bold hover:bg-accent/90 disabled:opacity-60"
          >
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4" />}
            {importing ? "Importing…" : `Import ${parsed.length} book${parsed.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}
    </section>
  );
}