import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import PdfUploadForm from "@/components/admin/pdf/PdfUploadForm";
import PdfJobList from "@/components/admin/pdf/PdfJobList";
import { FileUp, FileText } from "lucide-react";

export default function AdminPdfImport() {
  const [jobs, setJobs] = useState([]);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [j, b] = await Promise.all([
        base44.entities.PdfImportJob.list("-created_date", 50),
        base44.entities.Book.list("-created_date", 100),
      ]);
      setJobs(j || []);
      setBooks(b || []);
    } catch {
      setJobs([]);
      setBooks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <FileUp className="w-6 h-6 text-primary" /> PDF Import
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Upload a story PDF, extract the text layer, review, and publish.
        </p>
      </header>

      <PdfUploadForm onImported={load} />

      <section className="mt-8">
        <h2 className="font-bold mb-3">Import jobs</h2>
        {loading ? (
          <div className="text-sm text-muted-foreground">Loading…</div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center">
            <FileText className="w-10 h-10 mx-auto text-muted-foreground/50" />
            <p className="mt-3 font-medium">No PDFs imported yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Upload your first story PDF above. The flow goes:
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              queued → processing → review → ready
            </p>
          </div>
        ) : (
          <PdfJobList jobs={jobs} books={books} />
        )}
      </section>
    </div>
  );
}