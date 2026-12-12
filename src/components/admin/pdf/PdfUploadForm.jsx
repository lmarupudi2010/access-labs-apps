import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Upload, Loader2, AlertTriangle, FileCheck2 } from "lucide-react";
import { extractPdfPages, PDF_MAX_MB } from "@/lib/pdfExtract";
import { newBookPriceFields } from "@/lib/newBookPrice";

const LANGS = [
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "hi", label: "Hindi" },
  { value: "te", label: "Telugu" },
];

export default function PdfUploadForm({ onImported }) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    title: "",
    author: "Rao Marupudi",
    language: "en",
    ageRange: "",
    subscriptionEligible: true,
    price: 0,
  });
  const [pdfFile, setPdfFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [duplicate, setDuplicate] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Duplicate title detection (debounced).
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      if (!form.title.trim()) {
        setDuplicate(false);
        return;
      }
      try {
        const existing = await base44.entities.Book.filter({
          title: form.title.trim(),
        });
        if (!cancelled)
          setDuplicate(Array.isArray(existing) && existing.length > 0);
      } catch {
        if (!cancelled) setDuplicate(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [form.title]);

  const onPdfChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.type && f.type !== "application/pdf" && !/\.pdf$/i.test(f.name || "")) {
      toast({
        title: "Invalid file",
        description: "Please choose a PDF file.",
        variant: "destructive",
      });
      return;
    }
    if (f.size > PDF_MAX_MB * 1024 * 1024) {
      toast({
        title: "File too large",
        description: `Max ${PDF_MAX_MB}MB.`,
        variant: "destructive",
      });
      return;
    }
    setPdfFile(f);
  };

  const onCoverChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast({
        title: "Invalid cover",
        description: "Cover must be an image.",
        variant: "destructive",
      });
      return;
    }
    setCoverFile(f);
  };

  const canSubmit = form.title.trim() && pdfFile && !busy;

  const submit = async () => {
    if (!form.title.trim())
      return toast({ title: "Title required", variant: "destructive" });
    if (!pdfFile)
      return toast({ title: "PDF required", variant: "destructive" });
    setBusy(true);
    setProgress({ current: 0, total: 0, stage: "Uploading PDF…" });
    let book, job;
    try {
      // 1. Upload PDF (private — archival only, never rendered to readers).
      const upPdf = await base44.integrations.Core.UploadPrivateFile({
        file: pdfFile,
      });
      // 2. Upload cover (public — rendered in catalog).
      let coverUrl = "";
      if (coverFile) {
        const upCover = await base44.integrations.Core.UploadPublicFile({
          file: coverFile,
        });
        coverUrl = upCover.file_url;
      }
      const isFree = !form.subscriptionEligible && Number(form.price) === 0;
      // 3. Create the Book (queued, unpublished).
      book = await base44.entities.Book.create({
        title: form.title.trim(),
        author: form.author || "Rao Marupudi",
        language: form.language,
        ageRange: form.ageRange,
        subscriptionEligible: form.subscriptionEligible,
        price: Number(form.price) || 0,
        isFree,
        coverImageUrl: coverUrl,
        sourcePdfUrl: upPdf.file_uri,
        importStatus: "queued",
        isPublished: false,
        readAlongEnabled: true,
      });
      // 4. Create the import job + flip to processing.
      const now = new Date().toISOString();
      job = await base44.entities.PdfImportJob.create({
        bookId: book.id,
        fileName: pdfFile.name,
        pdfUrl: upPdf.file_uri,
        status: "processing",
        startedAt: now,
      });
      await base44.entities.Book.update(book.id, {
        importStatus: "processing",
      });
      // 5. Client-side extraction with pdf.js (text layer per page).
      setProgress({ current: 0, total: 0, stage: "Extracting text…" });
      const { total, pages } = await extractPdfPages(pdfFile, (cur, tot) =>
        setProgress({ current: cur, total: tot, stage: "Extracting text…" })
      );
      // 6. Create BookPage recordsS (pageNumber >= 1 only). Never touch <= 0.
      const records = pages.map((p) => ({
        bookId: book.id,
        pageNumber: p.pageNumber,
        pageText: p.pageText,
        extractedFromPdf: true,
        isPublished: false,
      }));
      if (records.length)
        await base44.entities.BookPage.bulkCreate(records);
      // 7. Finalize book + job.
      await base44.entities.Book.update(book.id, {
        pageCount: total,
        importStatus: "review",
        // This book was created above. A free import stays free. 100 pages or
        // more does not get a price from the page-count rule.
        ...(newBookPriceFields(total, isFree) || {}),
      });
      await base44.entities.PdfImportJob.update(job.id, {
        totalPagesDetected: total,
        pagesImported: records.length,
        status: "completed",
        finishedAt: new Date().toISOString(),
      });
      toast({
        title: "Import complete",
        description: `${total} pages extracted — ready for review.`,
      });
      setForm({
        title: "",
        author: "Rao Marupudi",
        language: "en",
        ageRange: "",
        subscriptionEligible: true,
        price: 0,
      });
      setPdfFile(null);
      setCoverFile(null);
      if (onImported) onImported(book.id);
    } catch (err) {
      const msg = err?.message || "Import failed.";
      if (book) {
        try {
          await base44.entities.Book.update(book.id, {
            importStatus: "failed",
          });
        } catch {}
      }
      if (job) {
        try {
          await base44.entities.PdfImportJob.update(job.id, {
            status: "failed",
            errorMessage: msg,
            finishedAt: new Date().toISOString(),
          });
        } catch {}
      }
      toast({
        title: "Import failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="pdf-title">Title *</Label>
          <Input
            id="pdf-title"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="The Lighthouse of Bright Minds"
          />
          {duplicate && (
            <p className="text-xs text-amber-600 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> A book with this title already
              exists.
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pdf-author">Author</Label>
          <Input
            id="pdf-author"
            value={form.author}
            onChange={(e) => set("author", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pdf-lang">Language</Label>
          <select
            id="pdf-lang"
            value={form.language}
            onChange={(e) => set("language", e.target.value)}
            className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm"
          >
            {LANGS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pdf-age">Age group</Label>
          <Input
            id="pdf-age"
            value={form.ageRange}
            onChange={(e) => set("ageRange", e.target.value)}
            placeholder="4–8"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="pdf-price">Price (for non-free, non-subscription books)</Label>
          <Input
            id="pdf-price"
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(e) => set("price", e.target.value)}
          />
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-border p-3">
        <div>
          <div className="font-medium text-sm">Subscription required</div>
          <div className="text-xs text-muted-foreground">
            Members read it with their membership; otherwise the price above applies.
          </div>
        </div>
        <Switch
          checked={form.subscriptionEligible}
          onCheckedChange={(v) => set("subscriptionEligible", v)}
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Story PDF *</Label>
          <label className="flex items-center gap-2 rounded-xl border border-dashed border-border p-3 cursor-pointer hover:bg-muted/50">
            <Upload className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm truncate">
              {pdfFile ? pdfFile.name : "Choose PDF (max 50MB)"}
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={onPdfChange}
            />
          </label>
        </div>
        <div className="space-y-1.5">
          <Label>Cover image (optional)</Label>
          <label className="flex items-center gap-2 rounded-xl border border-dashed border-border p-3 cursor-pointer hover:bg-muted/50">
            <Upload className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm truncate">
              {coverFile ? coverFile.name : "Choose image"}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={onCoverChange}
            />
          </label>
        </div>
      </div>

      {progress && (
        <div className="rounded-xl bg-muted/50 p-3 text-sm">
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{progress.stage}</span>
            {progress.total > 0 && (
              <span className="text-muted-foreground">
                {progress.current}/{progress.total}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <Button onClick={submit} disabled={!canSubmit} className="gap-2">
          {busy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileCheck2 className="w-4 h-4" />
          )}
          Import & extract
        </Button>
      </div>
    </div>
  );
}