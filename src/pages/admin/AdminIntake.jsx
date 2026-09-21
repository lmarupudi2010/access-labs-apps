import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, RefreshCw, FolderUp } from "lucide-react";
import AllBooksTable from "@/components/admin/intake/AllBooksTable";
import QaBoard from "@/components/admin/intake/QaBoard";
import FilesByBook from "@/components/admin/intake/FilesByBook";

export default function AdminIntake() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [books, setBooks] = useState([]);
  const [files, setFiles] = useState([]);
  const [issues, setIssues] = useState([]);

  const load = useCallback(async () => {
    try {
      const [b, f, q] = await Promise.all([
        base44.entities.Books.list("-updated_date", 500),
        base44.entities.Files.list(null, 1000),
        base44.entities.QA_Issues.list(null, 1000),
      ]);
      setBooks(b || []);
      setFiles(f || []);
      setIssues(q || []);
    } catch (e) {
      toast({ title: "Load failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const runScan = async () => {
    setScanning(true);
    try {
      const res = await base44.functions.invoke("processIntakePackage", {});
      const data = res.data || res;
      const results = data.results || [];
      const ingested = results.filter((r) => r.status === "ingested").length;
      const updated = results.filter((r) => r.status === "updated").length;
      const errors = results.filter((r) => r.status === "error").length;
      toast({
        title: "Intake scan complete",
        description: `${ingested} ingested · ${updated} updated${errors ? ` · ${errors} errors` : ""}`,
        variant: errors ? "destructive" : "default",
      });
      await load();
    } catch (e) {
      toast({ title: "Scan failed", description: e.message, variant: "destructive" });
    } finally {
      setScanning(false);
    }
  };

  const booksById = {};
  for (const b of books) booksById[b.book_id] = b;

  const needsFixes = books.filter(
    (b) => (b.missing_files && b.missing_files.trim()) || b.blocking_issues > 0
  );
  const ready = books.filter((b) => b.approval_ready);

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Intake Dashboard</h1>
          <p className="text-muted-foreground">
            CSV-first intake review: Books, Files, and QA issues in one place.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/Admin/Production"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <FolderUp className="w-4 h-4" /> Tracker
          </Link>
          <button
            onClick={runScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Run intake scan
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <Tabs defaultValue="all">
          <TabsList className="mb-4 flex-wrap h-auto">
            <TabsTrigger value="all">All Books ({books.length})</TabsTrigger>
            <TabsTrigger value="needs">Needs Fixes ({needsFixes.length})</TabsTrigger>
            <TabsTrigger value="ready">Ready for Approval ({ready.length})</TabsTrigger>
            <TabsTrigger value="qa">QA Board ({issues.length})</TabsTrigger>
            <TabsTrigger value="files">Files by Book ({files.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="all"><AllBooksTable books={books} /></TabsContent>
          <TabsContent value="needs"><AllBooksTable books={needsFixes} /></TabsContent>
          <TabsContent value="ready"><AllBooksTable books={ready} /></TabsContent>
          <TabsContent value="qa"><QaBoard issues={issues} booksById={booksById} /></TabsContent>
          <TabsContent value="files"><FilesByBook files={files} booksById={booksById} /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}