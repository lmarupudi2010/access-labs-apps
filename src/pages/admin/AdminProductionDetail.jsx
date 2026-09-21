import React, { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, Loader2 } from "lucide-react";
import TitleRecordPanel from "@/components/admin/production/TitleRecordPanel";
import UploadSection from "@/components/admin/production/UploadSection";
import QASection from "@/components/admin/production/QASection";
import PublishSection from "@/components/admin/production/PublishSection";
import { SECTIONS } from "@/lib/productionStages";

export default function AdminProductionDetail() {
  const { bookId } = useParams();
  const [loading, setLoading] = useState(true);
  const [book, setBook] = useState(null);
  const [stages, setStages] = useState({});
  const [issues, setIssues] = useState([]);
  const [logs, setLogs] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, stageRecs, issueRecs, logRecs] = await Promise.all([
        base44.entities.Book.get(bookId),
        base44.entities.ProductionStage.filter({ bookId }, null, 50),
        base44.entities.ProductionIssue.filter({ bookId }, "-created_date", 500),
        base44.entities.QAApprovalLog.filter({ bookId }, "-date", 200),
      ]);
      setBook(b);
      const map = {};
      for (const s of stageRecs || []) if (s.status !== "Archived") map[s.stage] = s;
      setStages(map);
      setIssues(issueRecs || []);
      setLogs(logRecs || []);
    } catch (e) {
      setBook(null);
    } finally {
      setLoading(false);
    }
  }, [bookId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="p-10 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!book) {
    return (
      <div className="p-10 text-center">
        <p className="text-muted-foreground">Book not found.</p>
        <Link to="/Admin/Production" className="text-primary hover:underline text-sm">Back to tracker</Link>
      </div>
    );
  }

  const logsByStage = (stage) => logs.filter((l) => l.stage === stage);
  const issuesByStage = (stage) => issues.filter((i) => i.stage === stage);

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <Link to="/Admin/Production" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Back to tracker
      </Link>

      <TitleRecordPanel book={book} onSaved={load} />

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {SECTIONS.filter((s) => s.fileKind).map((section) => (
          <UploadSection
            key={section.key}
            section={section}
            book={book}
            stageRec={stages[section.stage]}
            issues={issuesByStage(section.stage)}
            logs={logsByStage(section.stage)}
            onRefresh={load}
          />
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <QASection
          book={book}
          stageRec={stages["Release"]}
          issues={issues}
          logs={logsByStage("Release")}
          onRefresh={load}
        />
        <PublishSection book={book} stages={stages} onRefresh={load} />
      </div>
    </div>
  );
}