import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Eye, Globe2, Loader2, Save } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import TranslationStatusBadge from "@/components/translator/TranslationStatusBadge";
import TranslationPreview from "@/components/translator/TranslationPreview";

// The side-by-side workspace: the English page on the left, the translation on
// the right, one row per page so the two always line up.
export default function TranslationEditor({ id, onBack, onChanged }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [meta, setMeta] = useState(null);
  const [title, setTitle] = useState("");
  const [pages, setPages] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [translators, setTranslators] = useState([]);
  const [assignedTo, setAssignedTo] = useState("");
  const [assignedName, setAssignedName] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await base44.functions.invoke("translationStudio", { action: "get", id });
        if (cancelled) return;
        setMeta({ ...res.data.translation, book: res.data.book });
        setTitle(res.data.translation.title || "");
        setPages(res.data.pages || []);
        setDirty(false);
        setAssignedTo(res.data.translation.assigned_to_id || "");
        setAssignedName(res.data.translation.assigned_to_name || "");
        setIsAdmin(res.data.isAdmin === true);
        if (res.data.isAdmin) {
          const people = await base44.functions.invoke("translationStudio", { action: "reviewers" });
          if (!cancelled) setTranslators(people.data.reviewers || []);
        }
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.error || "This translation could not be opened.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const editPage = (pageNumber, text) => {
    setPages((prev) => prev.map((p) => (p.pageNumber === pageNumber ? { ...p, translatedText: text } : p)));
    setDirty(true);
  };

  const save = async () => {
    const pageTexts = pages
      .filter((p) => (p.translatedText || "").trim())
      .map((p) => ({ pageNumber: p.pageNumber, text: p.translatedText }));
    if (pageTexts.length === 0) {
      toast({ title: "Nothing to save", description: "Add the translated text for at least one page." });
      return false;
    }
    setBusy("save");
    try {
      const res = await base44.functions.invoke("translationStudio", {
        action: "save",
        id,
        title,
        page_texts: pageTexts,
      });
      setDirty(false);
      setMeta((prev) => ({
        ...prev,
        status: res.data.status,
        reviewer_name: res.data.withdrewReview ? "" : prev.reviewer_name,
        reviewed_at: res.data.withdrewReview ? null : prev.reviewed_at,
      }));
      onChanged?.();
      toast({
        title: "Saved",
        description: res.data.withdrewReview
          ? "Your edits are saved. This translation needs reviewing again before it can be published."
          : "Your edits are saved.",
      });
      return true;
    } catch (err) {
      toast({ title: "Could not save", description: err?.response?.data?.error || "Please try again." });
      return false;
    } finally {
      setBusy("");
    }
  };

  // Hand the story to a translator, or clear it back to the unassigned pool.
  const assign = async (userId) => {
    setBusy("assign");
    try {
      const res = await base44.functions.invoke("translationStudio", { action: "assign", id, userId });
      setAssignedTo(res.data.assigned_to_id || "");
      setAssignedName(res.data.assigned_to_name || "");
      onChanged?.();
      toast({
        title: res.data.assigned_to_id ? "Story assigned" : "Assignment cleared",
        description: res.data.assigned_to_name
          ? `${res.data.assigned_to_name} is now reading this story.`
          : "This story is back in the unassigned pool.",
      });
    } catch (err) {
      toast({ title: "Could not assign", description: err?.response?.data?.error || "Please try again." });
    } finally {
      setBusy("");
    }
  };

  const markReviewed = async () => {
    if (dirty) {
      const ok = await save();
      if (!ok) return;
    }
    setBusy("review");
    try {
      const res = await base44.functions.invoke("translationStudio", { action: "review", id });
      setMeta((prev) => ({
        ...prev,
        status: res.data.status,
        reviewer_name: res.data.reviewer_name,
        reviewed_at: new Date().toISOString(),
      }));
      onChanged?.();
      toast({ title: "Marked as reviewed", description: "This translation is ready to publish." });
    } catch (err) {
      toast({ title: "Could not mark as reviewed", description: err?.response?.data?.error || "Please try again." });
    } finally {
      setBusy("");
    }
  };

  // Publish puts the translated pages live on the book. It stays off until every
  // English page carries a translation, so the switch can never appear on a book
  // whose pages are not all translated.
  const publish = async () => {
    if (dirty) {
      const ok = await save();
      if (!ok) return;
    }
    setBusy("publish");
    try {
      const res = await base44.functions.invoke("translationStudio", { action: "publish", id });
      setMeta((prev) => ({ ...prev, status: "published" }));
      onChanged?.();
      toast({
        title: "Edición en español publicada",
        description: `${res.data.pages} páginas ya se pueden leer en español.`,
      });
    } catch (err) {
      toast({
        title: "Could not publish this edition",
        description: err?.response?.data?.error || "Please try again.",
      });
    } finally {
      setBusy("");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading the story…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
        <p className="text-sm text-foreground">{error}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to the list
        </Button>
      </div>
    );
  }

  const sourceCount = pages.filter((page) => (page.sourceText || "").trim()).length;
  const translatedCount = pages.filter(
    (page) => (page.sourceText || "").trim() && (page.translatedText || "").trim()
  ).length;
  const complete = sourceCount > 0 && translatedCount === sourceCount;
  const isSpanish = meta?.language === "es";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" /> All translations
        </Button>
        <TranslationStatusBadge status={meta?.status} />
      </div>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">{meta?.book?.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Translating into {meta?.languageLabel}
            {meta?.reviewer_name ? ` · reviewed by ${meta.reviewer_name}` : ""}
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {sourceCount > 0
              ? `${translatedCount} of ${sourceCount} pages translated`
              : "This book has no pages to translate yet"}
            {complete && isSpanish && meta?.status !== "published" ? " · ready to publish" : ""}
          </p>
          {isSpanish && meta?.status === "published" && (
            <Link
              to={`/es/${meta?.book?.slug || meta?.book?.id}`}
              className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <Globe2 className="h-4 w-4" /> View the Spanish edition
            </Link>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setPreviewOpen(true)} disabled={pages.length === 0}>
            <Eye className="mr-1 h-4 w-4" /> Preview
          </Button>
          <Button variant="outline" onClick={save} disabled={!dirty || !!busy}>
            {busy === "save" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
            Save changes
          </Button>
          <Button onClick={markReviewed} disabled={!!busy || meta?.status === "reviewed"}>
            {busy === "review" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}
            Mark as reviewed
          </Button>
          {isSpanish && (
            <Button
              onClick={publish}
              disabled={!!busy || !complete || meta?.status === "published"}
              title={complete ? "" : "Translate every page first"}
            >
              {busy === "publish" ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Globe2 className="mr-1 h-4 w-4" />
              )}
              Publish Spanish edition
            </Button>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Title (English)</p>
            <p className="mt-1 text-sm text-foreground">{meta?.book?.title}</p>
          </div>
          <div>
            <label
              htmlFor="translated-title"
              className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Title ({meta?.languageLabel})
            </label>
            <Input
              id="translated-title"
              className="mt-1"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
            />
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assigned to</p>
            <p className="mt-1 text-sm text-foreground">{assignedName || "Nobody yet"}</p>
          </div>
          {isAdmin && (
            <label className="text-sm text-muted-foreground">
              Hand this story to a translator
              <select
                value={assignedTo}
                onChange={(event) => assign(event.target.value)}
                disabled={busy === "assign"}
                className="mt-1 block w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm text-foreground sm:w-64"
              >
                <option value="">Nobody</option>
                {translators.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.full_name || person.email}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {pages.map((page) => (
          <div key={page.pageNumber} className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Page {page.pageNumber}
              </span>
            </div>
            <div className="grid gap-0 sm:grid-cols-2">
              <div className="border-b border-border p-4 sm:border-b-0 sm:border-r">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Original · English</p>
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground">
                  {page.sourceText || "—"}
                </p>
              </div>
              <div className="p-4">
                <label
                  htmlFor={`page-${page.pageNumber}`}
                  className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Translation · {meta?.languageLabel}
                </label>
                <textarea
                  id={`page-${page.pageNumber}`}
                  value={page.translatedText}
                  onChange={(e) => editPage(page.pageNumber, e.target.value)}
                  rows={Math.max(4, Math.ceil((page.translatedText || "").length / 60))}
                  className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-[15px] leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Write the translation for this page…"
                />
              </div>
            </div>
          </div>
        ))}
        {pages.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            This book has no pages to compare yet.
          </p>
        )}
      </div>

      <TranslationPreview
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={title}
        language={meta?.language}
        languageLabel={meta?.languageLabel}
        pages={pages}
      />
    </div>
  );
}