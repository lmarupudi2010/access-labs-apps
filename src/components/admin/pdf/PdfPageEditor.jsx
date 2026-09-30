import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Loader2,
  Save,
  CheckCircle2,
  Merge,
  SplitSquareHorizontal,
  Trash2,
  Upload,
  ImageIcon,
} from "lucide-react";
import { isValidStorageUrl } from "@/lib/storageUrl";

// Review editor for a PDF-imported book. Only ever touches BookPage records
// with pageNumber >= 1. The readerHtml chunk records (pageNumber <= 0) are
// never read, overwritten, or deleted here.
export default function PdfPageEditor({ book }) {
  const { toast } = useToast();
  const bookId = book.id;
  const [pages, setPages] = useState([]);
  const [deletedIds, setDeletedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const [storageHosts, setStorageHosts] = useState([]);

  // R2-served illustrations and narration live on the app's own CDN host
  // rather than the built-in storage hosts, so fetch that host for validation.
  useEffect(() => {
    base44.functions
      .invoke("getStorageHosts", {})
      .then((r) => setStorageHosts(r.data?.hosts || []))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const all = await base44.entities.BookPage.filter({ bookId });
      // pageNumber >= 1 only — chunk pages (<= 0) are out of bounds.
      const list = (all || [])
        .filter((p) => (p.pageNumber || 0) >= 1)
        .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
        .map((p) => ({
          id: p.id,
          pageNumber: p.pageNumber,
          pageText: p.pageText || "",
          illustrationUrl: p.illustrationUrl || "",
          narrationUrl: p.narrationUrl || "",
          durationMs: p.durationMs || null,
          extractedFromPdf: !!p.extractedFromPdf,
          _isNew: false,
          _dirty: false,
        }));
      setPages(list);
      setDeletedIds([]);
    } catch {
      setPages([]);
    } finally {
      setLoading(false);
    }
  }, [bookId]);

  useEffect(() => {
    load();
  }, [load]);

  const patch = (i, changes) =>
    setPages((prev) => {
      const n = [...prev];
      n[i] = { ...n[i], ...changes, _dirty: true };
      return n;
    });

  const mergeWithNext = (i) => {
    setPages((prev) => {
      if (i < 0 || i >= prev.length - 1) return prev;
      const a = prev[i];
      const b = prev[i + 1];
      const merged = {
        ...a,
        pageText: [a.pageText, b.pageText].filter(Boolean).join("\n\n"),
        illustrationUrl: a.illustrationUrl || b.illustrationUrl,
        narrationUrl: a.narrationUrl || b.narrationUrl,
        _dirty: true,
      };
      const n = [...prev];
      n[i] = merged;
      n.splice(i + 1, 1);
      return n;
    });
    setDeletedIds((d) => {
      const b = pages[i + 1];
      return b && b.id && !b._isNew ? [...d, b.id] : d;
    });
  };

  const splitPage = (i) => {
    setPages((prev) => {
      const p = prev[i];
      const text = p.pageText || "";
      const mid = Math.floor(text.length / 2);
      let at = mid;
      const nl = text.lastIndexOf("\n", mid);
      if (nl >= Math.floor(mid * 0.5)) at = nl + 1;
      else {
        const dot = text.lastIndexOf(". ", mid);
        if (dot >= Math.floor(mid * 0.5)) at = dot + 2;
      }
      const first = text.slice(0, at).trim();
      const second = text.slice(at).trim();
      const newPage = {
        pageNumber: (p.pageNumber || 0) + 1,
        pageText: second,
        illustrationUrl: "",
        narrationUrl: "",
        durationMs: null,
        extractedFromPdf: true,
        _isNew: true,
        _dirty: false,
      };
      const n = [...prev];
      n[i] = { ...p, pageText: first, _dirty: true };
      n.splice(i + 1, 0, newPage);
      return n;
    });
  };

  const deletePage = (i) => {
    setPages((prev) => {
      const p = prev[i];
      const n = [...prev];
      n.splice(i, 1);
      return n;
    });
    setDeletedIds((d) => {
      const p = pages[i];
      return p && p.id && !p._isNew ? [...d, p.id] : d;
    });
  };

  const uploadAsset = async (i, file, field) => {
    if (!file) return;
    if (!file.type.startsWith("image/") && !file.type.startsWith("audio/")) {
      toast({
        title: "Unsupported file",
        description: "Use an image for illustrations or an audio file for narration.",
        variant: "destructive",
      });
      return;
    }
    setUploadingIdx(i);
    try {
      const up = await base44.integrations.Core.UploadPublicFile({ file });
      patch(i, { [field]: up.file_url });
    } catch (e) {
      toast({
        title: "Upload failed",
        description: e?.message,
        variant: "destructive",
      });
    } finally {
      setUploadingIdx(null);
    }
  };

  const save = async (publish) => {
    if (busy) return;
    setBusy(true);
    try {
      // 1. Delete removed existing pages.
      for (const id of deletedIds) {
        try {
          await base44.entities.BookPage.delete(id);
        } catch {}
      }
      // 2. Create new pages with their final page number.
      for (let i = 0; i < pages.length; i++) {
        const p = pages[i];
        if (p._isNew) {
          const created = await base44.entities.BookPage.create({
            bookId,
            pageNumber: i + 1,
            pageText: p.pageText || "",
            illustrationUrl: p.illustrationUrl || "",
            narrationUrl: p.narrationUrl || "",
            durationMs: p.durationMs || null,
            extractedFromPdf: true,
            isPublished: false,
          });
          p.id = created.id;
          p._isNew = false;
        }
      }
      // 3. Update dirty existing pages (fields only).
      for (const p of pages) {
        if (!p._isNew && p._dirty) {
          await base44.entities.BookPage.update(p.id, {
            pageText: p.pageText || "",
            illustrationUrl: p.illustrationUrl || "",
            narrationUrl: p.narrationUrl || "",
            durationMs: p.durationMs || null,
          });
        }
      }
      // 4. Renumber 1..N (and publish pages if requested) in one pass.
      if (pages.length) {
        const bulk = pages.map((p, i) => ({
          id: p.id,
          pageNumber: i + 1,
          ...(publish ? { isPublished: true } : {}),
        }));
        await base44.entities.BookPage.bulkUpdate(bulk);
      }
      // 5. Update the book status.
      await base44.entities.Book.update(
        bookId,
        publish
          ? { importStatus: "ready", isPublished: true }
          : { importStatus: "review", isPublished: false }
      );
      toast({
        title: publish ? "Published" : "Saved",
        description: publish
          ? "Book is now live in the catalog."
          : "Saved as draft (review).",
      });
      await load();
    } catch (err) {
      toast({
        title: "Save failed",
        description: err?.message,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading)
    return (
      <div className="text-sm text-muted-foreground flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading pages…
      </div>
    );

  if (!pages.length)
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No pages found. Import a PDF first, or pages may still be processing.
      </div>
    );

  return (
    <div className="space-y-4">
      {pages.map((p, i) => {
        const scanned = p.extractedFromPdf && !p.pageText.trim();
        return (
          <div
            key={p.id || `new-${i}`}
            className="rounded-2xl border border-border bg-card p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm">Page {i + 1}</div>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => mergeWithNext(i)}
                  disabled={i >= pages.length - 1}
                  title="Merge with next page"
                  className="gap-1 h-8"
                >
                  <Merge className="w-3.5 h-3.5" /> Merge
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => splitPage(i)}
                  title="Split into two pages"
                  className="gap-1 h-8"
                >
                  <SplitSquareHorizontal className="w-3.5 h-3.5" /> Split
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deletePage(i)}
                  title="Delete page"
                  className="gap-1 h-8 text-rose-600 hover:text-rose-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            {scanned && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-xs text-amber-800">
                This page looks like a scanned image. Type the story text below,
                or run OCR before uploading.
              </div>
            )}

            <Textarea
              value={p.pageText}
              onChange={(e) => patch(i, { pageText: e.target.value })}
              placeholder="Page story text…"
              className="min-h-[120px]"
            />

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <ImageIcon className="w-3 h-3" /> Illustration
                </div>
                {p.illustrationUrl && isValidStorageUrl(p.illustrationUrl, storageHosts) ? (
                  <div className="flex items-center gap-2">
                    <img
                      src={p.illustrationUrl}
                      alt=""
                      className="w-12 h-12 rounded-lg object-cover border border-border"
                    />
                    <button
                      onClick={() => patch(i, { illustrationUrl: "" })}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center gap-2 rounded-lg border border-dashed border-border p-2 cursor-pointer hover:bg-muted/50 text-xs">
                    {uploadingIdx === i ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    Upload image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        uploadAsset(i, e.target.files?.[0], "illustrationUrl")
                      }
                    />
                  </label>
                )}
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium text-muted-foreground">
                  Narration audio
                </div>
                {p.narrationUrl && isValidStorageUrl(p.narrationUrl, storageHosts) ? (
                  <div className="flex items-center gap-2">
                    <audio
                      src={p.narrationUrl}
                      controls
                      className="h-8 w-full max-w-[180px]"
                    />
                    <button
                      onClick={() => patch(i, { narrationUrl: "" })}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center gap-2 rounded-lg border border-dashed border-border p-2 cursor-pointer hover:bg-muted/50 text-xs">
                    <Upload className="w-3.5 h-3.5" />
                    Upload audio
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) =>
                        uploadAsset(i, e.target.files?.[0], "narrationUrl")
                      }
                    />
                  </label>
                )}
                <Input
                  type="number"
                  min="0"
                  placeholder="Duration (ms)"
                  value={p.durationMs ?? ""}
                  onChange={(e) =>
                    patch(i, {
                      durationMs: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>
          </div>
        );
      })}

      <div className="sticky bottom-0 flex flex-wrap gap-2 bg-background/90 backdrop-blur p-3 rounded-t-xl border-t border-border">
        <Button onClick={() => save(false)} disabled={busy} variant="outline" className="gap-2">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save without publishing
        </Button>
        <Button onClick={() => save(true)} disabled={busy} className="gap-2">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          Approve and publish
        </Button>
      </div>
    </div>
  );
}