import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { FileText } from "lucide-react";
import { columnForPrintable } from "@/lib/freePrintableColumns";

// The title's own guide and worksheets, collected from Guide and Printable.
// Only records that really exist for this book are listed; with none, the panel
// says so rather than inventing material.
export default function TeacherMaterialsPanel({ bookId }) {
  const [state, setState] = useState("loading");
  const [guides, setGuides] = useState([]);
  const [printables, setPrintables] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [guideRows, printableRows] = await Promise.all([
        base44.entities.Guide.filter({ status: "published" }, "-created_date", 100).catch(() => []),
        base44.entities.Printable.filter({ related_book: bookId, isPublished: true }, "sortOrder", 50).catch(() => []),
      ]);
      if (cancelled) return;
      setGuides((guideRows || []).filter((g) => (g.related_books || []).includes(bookId)));
      const printableList = printableRows?.items || printableRows || [];
      setPrintables(printableList.filter((item) => columnForPrintable(item)));
      setState("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  const empty = state === "ready" && guides.length === 0 && printables.length === 0;

  return (
    <aside className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
        <FileText className="w-4 h-4 text-primary" /> For this title
      </h2>

      {state === "loading" && <p className="mt-2 text-sm text-muted-foreground">Looking for guides and worksheets…</p>}

      {guides.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Guide</h3>
          <ul className="mt-2 space-y-1.5">
            {guides.map((guide) => (
              <li key={guide.id}>
                <Link to={`/guides/${guide.slug || guide.id}`} className="text-sm font-semibold text-primary hover:underline">
                  {guide.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {printables.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Worksheets</h3>
          <ul className="mt-2 space-y-1.5">
            {printables.map((printable) => (
              <li key={printable.id}>
                <Link
                  to={`/catalog/printables/${printable.id}`}
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  {printable.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {empty && <p className="mt-3 text-sm text-muted-foreground">No guide yet for this title.</p>}
    </aside>
  );
}