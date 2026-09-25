import React, { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, Loader2 } from "lucide-react";
import TitleRecordPanel from "@/components/admin/production/TitleRecordPanel";
import UploadSection from "@/components/admin/production/UploadSection";
import QASection from "@/components/admin/production/QASection";
import PublishSection from "@/components/admin/production/PublishSection";
import GeneratePublishHtml from "@/components/admin/production/GeneratePublishHtml";
import StagePipelinePanel from "@/components/admin/production/StagePipelinePanel";
import FilesPanel from "@/components/admin/production/FilesPanel";
import QaIssuesPanel from "@/components/admin/production/QaIssuesPanel";
import ApprovalLogPanel from "@/components/admin/production/ApprovalLogPanel";
import { SECTIONS } from "@/lib/productionStages";

export default function AdminProductionDetail() {
  const { bookId } = useParams();
  const [loading, setLoading] = useState(true);
  const [bookRecord, setBookRecord] = useState(null);
  const [book, setBook] = useState(null);
  const [stages, setStages] = useState({});
  const [stageRecs, setStageRecs] = useState([]);
  const [files, setFiles] = useState([]);
  const [qaIssues, setQaIssues] = useState([]);
  const [logs, setLogs] = useState([]);
  const [prodIssues, setProdIssues] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // bookId is the Books entity record id; load it to get book_id (folder key)
      const br = await base44.entities.Books.get(bookId);
      setBookRecord(br);
      const folderKey = br?.book_id;

      const [stageRecsRaw, filesRecs, issueRecs] = await Promise.all([
        folderKey
          ? base44.entities.ProductionStage.filter({ title_id: folderKey }, "-updated_date", 50)
          : Promise.resolve([]),
        folderKey
          ? base44.entities.Files.filter({ book_id: folderKey }, "-uploaded_at", 200)
          : Promise.resolve([]),
        folderKey
          ? base44.entities.QA_Issues.filter({ book_id: folderKey }, "-created_date", 500)
          : Promise.resolve([]),
      ]);

      setStageRecs(stageRecsRaw || []);
      setFiles(filesRecs || []);
      setQaIssues(issueRecs || []);

      // Derive Book entity UUID from stage records for the interactive sections
      const bookEntityId = (stageRecsRaw || []).find((s) => s.bookId)?.bookId;
      if (bookEntityId) {
        const [b, pi, logRecs] = await Promise.all([
          base44.entities.Book.get(bookEntityId),
          base44.entities.ProductionIssue.filter({ bookId: bookEntityId }, "-created_date", 500),
          base44.entities.QAApprovalLog.filter({ bookId: bookEntityId }, "-date", 200),
        ]);
        setBook(b);
        setProdIssues(pi || []);
        setLogs(logRecs || []);
        const map = {};
        for (const s of stageRecsRaw || []) if (s.status !== "Archived") map[s.stage] = s;
        setStages(map);
      } else {
        setBook(null);
        setProdIssues([]);
        setLogs([]);
        setStages({});
      }
    } catch {
      setBookRecord(null);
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
  if (!bookRecord) {
    return (
      <div className="p-10 text-center">
        <p className="text-muted-foreground">Book not found.</p>
        <Link to="/Admin/Production" className="text-primary hover:underline text-sm">
          Back to tracker
        </Link>
      </div>
    );
  }

  const logsByStage = (stage) => logs.filter((l) => l.stage === stage);
  const prodIssuesByStage = (stage) => prodIssues.filter((i) => i.stage === stage);

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
      <Link
        to="/Admin/Production"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="w-4 h-4" /> Back to tracker
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold text-foreground">{bookRecord.title || "Untitled"}</h1>
        {bookRecord.status && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-muted text-muted-foreground">
            {bookRecord.status}
          </span>
        )}
        {bookRecord.approval_ready && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-600 text-white">
            Approval Ready
          </span>
        )}
      </div>

      {/* Read-only dashboard panels */}
      <StagePipelinePanel stages={stageRecs} />
      <div className="grid lg:grid-cols-2 gap-4">
        <FilesPanel files={files} />
        <QaIssuesPanel issues={qaIssues} />
      </div>
      <ApprovalLogPanel logs={logs} />

      {/* Interactive production sections (gate logic preserved) */}
      {book ? (
        <>
          <TitleRecordPanel book={book} onSaved={load} />
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {SECTIONS.filter((s) => s.fileKind).map((section) => (
              <UploadSection
                key={section.key}
                section={section}
                book={book}
                stageRec={stages[section.stage]}
                issues={prodIssuesByStage(section.stage)}
                logs={logsByStage(section.stage)}
                onRefresh={load}
              />
            ))}
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <QASection
              book={book}
              stageRec={stages["Release"]}
              issues={prodIssues}
              logs={logsByStage("Release")}
              onRefresh={load}
            />
            <PublishSection book={book} stages={stages} onRefresh={load} />
          </div>
          <GeneratePublishHtml book={book} />
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            No linked Book entity or production stages found for this intake record. Upload actions are unavailable until stages are created.
          </p>
        </div>
      )}
    </div>
  );
}