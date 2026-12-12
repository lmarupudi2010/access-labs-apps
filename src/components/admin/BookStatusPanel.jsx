import React, { useEffect, useState } from "react";
import { Loader2, Save, BookOpenCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Switch } from "@/components/ui/switch";

// Inline panel for updating a book record's status flags and stored page count,
// shown inside the BookPage manager so status and content are managed together.
export default function BookStatusPanel({ book, pageCount, onUpdated }) {
  const { toast } = useToast();
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!book) return;
    setDraft({
      isPublished: !!book.isPublished,
      subscriptionEligible: book.subscriptionEligible ?? true,
      readAlongEnabled: book.readAlongEnabled ?? true,
      featured: !!book.featured,
      pageCount: book.pageCount ?? pageCount ?? 0,
    });
  }, [book?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!book || !draft) return null;

  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await base44.entities.Book.update(book.id, {
        isPublished: draft.isPublished,
        subscriptionEligible: draft.subscriptionEligible,
        readAlongEnabled: draft.readAlongEnabled,
        featured: draft.featured,
        pageCount: Number(draft.pageCount) || 0,
      });
      toast({ title: "Book status updated" });
      if (onUpdated) await onUpdated();
    } catch (e) {
      toast({ title: "Update failed", description: (e && e.message) || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const rows = [
    { key: "isPublished", label: "Published", hint: "Visible in the public catalog" },
    { key: "readAlongEnabled", label: "Read-along enabled", hint: "Opens the in-app reader" },
    { key: "subscriptionEligible", label: "Subscription eligible", hint: "Included in membership" },
    { key: "featured", label: "Featured", hint: "Highlighted on the home page" },
  ];

  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <BookOpenCheck className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-extrabold text-foreground">Book status</h3>
        <span className="ml-auto text-xs text-muted-foreground">
          {pageCount} page{pageCount === 1 ? "" : "s"} created
        </span>
      </div>

      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
        {rows.map((r) => (
          <label key={r.key} className="flex items-start gap-3 cursor-pointer">
            <Switch
              checked={!!draft[r.key]}
              onCheckedChange={(v) => set(r.key, v)}
              className="mt-0.5"
            />
            <span>
              <span className="block text-sm font-semibold text-foreground">{r.label}</span>
              <span className="block text-xs text-muted-foreground">{r.hint}</span>
            </span>
          </label>
        ))}
        <label className="flex items-center gap-3">
          <span className="text-sm font-semibold text-foreground whitespace-nowrap">Stored page count</span>
          <input
            type="number"
            min={0}
            value={draft.pageCount}
            onChange={(e) => set("pageCount", e.target.value)}
            className="w-24 px-3 py-1.5 rounded-lg border border-border bg-background text-sm"
          />
        </label>
      </div>

      <div className="flex justify-end mt-4">
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save status
        </button>
      </div>
    </div>
  );
}