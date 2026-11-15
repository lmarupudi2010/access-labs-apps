import React, { useEffect, useState } from "react";
import {
  Loader2, Plus, Trash2, ChevronUp, ChevronDown, Save, Eye, CheckCircle2, AlertTriangle, X,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Image } from "@/components/ui/image";
import { buildPagesFromBookPages } from "@/lib/readerPages";
import BookStatusPanel from "@/components/admin/BookStatusPanel";

// "Read-Along Ready" validation for a book + its pages.
function validateBook(book, pages) {
  const issues = [];
  if (!pages || pages.length === 0) issues.push("No pages created");
  const hasCover = !!(book && book.coverImageUrl);
  for (const p of pages) {
    if (!p.pageText || !p.pageText.replace(/<[^>]+>/g, "").trim()) issues.push(`Page ${p.pageNumber}: missing text`);
    if (!p.illustrationUrl && !hasCover) issues.push(`Page ${p.pageNumber}: missing illustration (no cover fallback)`);
    if (p.sentenceTimings) {
      try { JSON.parse(p.sentenceTimings); } catch { issues.push(`Page ${p.pageNumber}: invalid sentence timings JSON`); }
      if (!p.narrationUrl) issues.push(`Page ${p.pageNumber}: timings set but no narration audio`);
    }
    if (p.wordTimings) {
      try { JSON.parse(p.wordTimings); } catch { issues.push(`Page ${p.pageNumber}: invalid word timings JSON`); }
    }
  }
  return { ready: issues.length === 0, issues };
}

const emptyPage = (pageNumber) => ({
  id: null,
  pageNumber,
  pageText: "",
  illustrationUrl: "",
  narrationUrl: "",
  sentenceTimings: "",
  wordTimings: "",
  isPublished: true,
});

// Master-detail manager for one book's BookPage rows.
export default function BookPageManager({ bookId }) {
  const { toast } = useToast();
  const [book, setBook] = useState(null);
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null); // page being edited
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(null); // 'illustration' | 'narration' | null
  const [preview, setPreview] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [b, list] = await Promise.all([
        base44.entities.Book.get(bookId),
        base44.entities.BookPage.filter({ bookId }),
      ]);
      setBook(b);
      const sorted = (list || []).sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
      setPages(sorted);
      if (sorted[0]) { setSelected(sorted[0]); setDraft({ ...sorted[0] }); }
      else { setSelected(null); setDraft(null); }
    } catch {
      toast({ title: "Failed to load pages", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [bookId]);

  const validation = validateBook(book, pages);

  const uploadFile = async (file, field) => {
    if (!file) return;
    setUploading(field);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setDraft((d) => ({ ...d, [field]: file_url }));
      toast({ title: "Uploaded", description: field === "illustrationUrl" ? "Illustration set" : "Narration audio set" });
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    } finally {
      setUploading(null);
    }
  };

  const saveDraft = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      if (draft.id) {
        await base44.entities.BookPage.update(draft.id, {
          pageNumber: draft.pageNumber,
          pageText: draft.pageText,
          illustrationUrl: draft.illustrationUrl || null,
          narrationUrl: draft.narrationUrl || null,
          sentenceTimings: draft.sentenceTimings || null,
          wordTimings: draft.wordTimings || null,
          isPublished: draft.isPublished,
        });
        toast({ title: "Page saved" });
      } else {
        const created = await base44.entities.BookPage.create({
          bookId,
          pageNumber: draft.pageNumber,
          pageText: draft.pageText,
          illustrationUrl: draft.illustrationUrl || null,
          narrationUrl: draft.narrationUrl || null,
          sentenceTimings: draft.sentenceTimings || null,
          wordTimings: draft.wordTimings || null,
          isPublished: draft.isPublished,
        });
        toast({ title: "Page created" });
        setDraft({ ...draft, id: created.id });
      }
      await load();
    } catch (e) {
      toast({ title: "Save failed", description: (e && e.message) || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const addPage = async () => {
    const nextNum = pages.length > 0 ? Math.max(...pages.map((p) => p.pageNumber || 0)) + 1 : 1;
    const np = emptyPage(nextNum);
    setSelected("new");
    setDraft({ ...np });
  };

  const deletePage = async (p) => {
    if (!confirm(`Delete page ${p.pageNumber}?`)) return;
    try {
      await base44.entities.BookPage.delete(p.id);
      toast({ title: "Page deleted" });
      if (selected && (selected === p.id || selected === "new")) { setSelected(null); setDraft(null); }
      await load();
    } catch {
      toast({ title: "Delete failed", variant: "destructive" });
    }
  };

  const movePage = async (index, dir) => {
    const a = pages[index];
    const b = pages[index + dir];
    if (!a || !b) return;
    try {
      await base44.entities.BookPage.bulkUpdate([
        { id: a.id, pageNumber: b.pageNumber },
        { id: b.id, pageNumber: a.pageNumber },
      ]);
      await load();
    } catch {
      toast({ title: "Reorder failed", variant: "destructive" });
    }
  };

  if (loading) return <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="w-5 h-5 animate-spin" /> Loading…</div>;

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-extrabold text-foreground">{book?.title}</h2>
          <p className="text-sm text-muted-foreground">{pages.length} page{pages.length === 1 ? "" : "s"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
            validation.ready ? "bg-primary/10 text-primary" : "bg-accent/20 text-accent-foreground"
          }`}>
            {validation.ready ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            {validation.ready ? "Read-Along Ready" : "Needs attention"}
          </span>
          <button onClick={() => setPreview(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-muted text-foreground font-semibold text-sm hover:bg-muted/70">
            <Eye className="w-4 h-4" /> Preview
          </button>
          <button onClick={addPage} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90">
            <Plus className="w-4 h-4" /> Add Page
          </button>
        </div>
      </div>

      <BookStatusPanel book={book} pageCount={pages.length} onUpdated={load} />

      {!validation.ready && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 mb-4 text-sm text-foreground">
          <ul className="list-disc pl-5 space-y-0.5">
            {validation.issues.slice(0, 8).map((iss, i) => <li key={i}>{iss}</li>)}
          </ul>
        </div>
      )}

      <div className="grid md:grid-cols-[260px_1fr] gap-5">
        {/* Page list */}
        <div className="space-y-1.5 max-h-[60vh] overflow-y-auto">
          {pages.map((p, i) => (
            <div
              key={p.id}
              className={`rounded-xl border p-2.5 cursor-pointer transition-colors ${
                selected === p.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
              }`}
              onClick={() => { setSelected(p.id); setDraft({ ...p }); }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-foreground">Page {p.pageNumber}</span>
                <div className="flex items-center gap-1">
                  <button onClick={(e) => { e.stopPropagation(); movePage(i, -1); }} disabled={i === 0} className="p-1 rounded hover:bg-muted disabled:opacity-30" aria-label="Move up"><ChevronUp className="w-4 h-4" /></button>
                  <button onClick={(e) => { e.stopPropagation(); movePage(i, 1); }} disabled={i === pages.length - 1} className="p-1 rounded hover:bg-muted disabled:opacity-30" aria-label="Move down"><ChevronDown className="w-4 h-4" /></button>
                  <button onClick={(e) => { e.stopPropagation(); deletePage(p); }} className="p-1 rounded hover:bg-destructive/10 text-destructive" aria-label="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                {(p.pageText || "").replace(/<[^>]+>/g, "").trim() || "Empty"} {!p.isPublished && "· hidden"}
              </p>
            </div>
          ))}
          {pages.length === 0 && <p className="text-sm text-muted-foreground px-2 py-4">No pages yet. Click "Add Page".</p>}
        </div>

        {/* Edit panel */}
        {draft ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <label className="text-sm font-semibold text-foreground">Page #</label>
              <input
                type="number"
                min={1}
                value={draft.pageNumber}
                onChange={(e) => setDraft({ ...draft, pageNumber: parseInt(e.target.value, 10) || 1 })}
                className="w-20 px-3 py-2 rounded-lg border border-border bg-background text-sm"
              />
              <label className="flex items-center gap-2 text-sm font-semibold text-foreground ml-auto">
                <input
                  type="checkbox"
                  checked={draft.isPublished}
                  onChange={(e) => setDraft({ ...draft, isPublished: e.target.checked })}
                  className="w-4 h-4 accent-primary"
                />
                Published
              </label>
            </div>

            <div>
              <label className="text-sm font-semibold text-foreground block mb-1">Page text (HTML)</label>
              <textarea
                value={draft.pageText}
                onChange={(e) => setDraft({ ...draft, pageText: e.target.value })}
                rows={6}
                placeholder="<p>Once upon a time…</p>"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-semibold text-foreground block mb-1">Illustration</label>
                {draft.illustrationUrl && (
                  <div className="rounded-lg overflow-hidden bg-muted aspect-[4/3] mb-2">
                    <Image
                      src={draft.illustrationUrl}
                      alt={`Illustration for page ${draft.pageNumber || "being edited"}`}
                      className="w-full h-full object-cover"
                      fittingType="fit"
                    />
                  </div>
                )}
                <input
                  type="url"
                  value={draft.illustrationUrl || ""}
                  onChange={(e) => setDraft({ ...draft, illustrationUrl: e.target.value })}
                  placeholder="Image URL"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm mb-2"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => uploadFile(e.target.files?.[0], "illustrationUrl")}
                  className="text-sm"
                />
                {uploading === "illustrationUrl" && <Loader2 className="w-4 h-4 animate-spin inline ml-2" />}
              </div>
              <div>
                <label className="text-sm font-semibold text-foreground block mb-1">Narration audio</label>
                {draft.narrationUrl && <audio src={draft.narrationUrl} controls className="w-full mb-2" />}
                <input
                  type="url"
                  value={draft.narrationUrl || ""}
                  onChange={(e) => setDraft({ ...draft, narrationUrl: e.target.value })}
                  placeholder="Audio URL (mp3)"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm mb-2"
                />
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(e) => uploadFile(e.target.files?.[0], "narrationUrl")}
                  className="text-sm"
                />
                {uploading === "narrationUrl" && <Loader2 className="w-4 h-4 animate-spin inline ml-2" />}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-semibold text-foreground block mb-1">Sentence timings (JSON)</label>
                <textarea
                  value={draft.sentenceTimings || ""}
                  onChange={(e) => setDraft({ ...draft, sentenceTimings: e.target.value })}
                  rows={3}
                  placeholder='[{"text":"…","start":0,"end":2.5}]'
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-sm font-semibold text-foreground block mb-1">Word timings (JSON)</label>
                <textarea
                  value={draft.wordTimings || ""}
                  onChange={(e) => setDraft({ ...draft, wordTimings: e.target.value })}
                  rows={3}
                  placeholder='[{"word":"…","start":0,"end":0.4}]'
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs font-mono"
                />
              </div>
            </div>

            <button
              onClick={saveDraft}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {draft.id ? "Save changes" : "Create page"}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center text-muted-foreground text-sm border border-dashed border-border rounded-xl py-16">
            Select a page to edit, or add a new one.
          </div>
        )}
      </div>

      {preview && <PreviewModal book={book} pages={pages} onClose={() => setPreview(false)} />}
    </div>
  );
}

function PreviewModal({ book, pages, onClose }) {
  const built = buildPagesFromBookPages(pages, book?.coverImageUrl);
  const [idx, setIdx] = useState(0);
  const page = built[idx];
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-background rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-extrabold text-foreground">Preview — {book?.title}</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
        </div>
        {built.length === 0 ? (
          <p className="text-muted-foreground text-center py-10">No pages to preview.</p>
        ) : (
          <>
            <div className="grid md:grid-cols-2 gap-6 items-start">
              <div className="rounded-2xl overflow-hidden bg-muted aspect-[4/3]">
                {page?.illustrationUrl ? (
                  <Image
                    src={page.illustrationUrl}
                    alt={`Page ${page?.pageNumber || idx + 1} illustration preview`}
                    className="w-full h-full object-cover"
                    fittingType="fit"
                  />
                ) : null}
              </div>
              <div className="text-lg leading-relaxed text-foreground" dangerouslySetInnerHTML={{ __html: (page?.paragraphs || []).map((p) => p.html).join("") }} />
            </div>
            <div className="flex items-center justify-center gap-3 mt-6">
              <button onClick={() => setIdx(Math.max(0, idx - 1))} disabled={idx === 0} className="px-3 py-2 rounded-lg bg-muted text-sm font-semibold disabled:opacity-40">Prev</button>
              <span className="text-sm font-semibold text-muted-foreground">{idx + 1} / {built.length}</span>
              <button onClick={() => setIdx(Math.min(built.length - 1, idx + 1))} disabled={idx === built.length - 1} className="px-3 py-2 rounded-lg bg-muted text-sm font-semibold disabled:opacity-40">Next</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}