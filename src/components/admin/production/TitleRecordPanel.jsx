import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Save, Loader2 } from "lucide-react";

// Edits the per-book production "title record" fields on the Book entity.
export default function TitleRecordPanel({ book, onSaved }) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    title: book?.title || "",
    author: book?.author || "",
    isbn: book?.isbn || "",
    trimSize: book?.trimSize || "",
    pageCount: book?.pageCount || 0,
    language: book?.language || "en",
    versionNumber: book?.versionNumber || "",
  });
  const [busy, setBusy] = useState(false);

  const set = (k, v) => setForm({ ...form, [k]: v });

  const save = async () => {
    setBusy(true);
    try {
      await base44.functions.invoke("saveProductionBook", { bookId: book.id, ...form, pageCount: Number(form.pageCount) || 0 });
      toast({ title: "Title record saved" });
      onSaved?.();
    } catch (e) {
      toast({ title: "Save failed", description: e.response?.data?.error || e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <h2 className="font-bold">Title Record</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="Title *"><Input value={form.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Author"><Input value={form.author} onChange={(e) => set("author", e.target.value)} /></Field>
        <Field label="ISBN"><Input value={form.isbn} onChange={(e) => set("isbn", e.target.value)} placeholder="10 or 13 digits" /></Field>
        <Field label="Trim size"><Input value={form.trimSize} onChange={(e) => set("trimSize", e.target.value)} placeholder='e.g. 8.5" x 11"' /></Field>
        <Field label="Page count"><Input type="number" value={form.pageCount} onChange={(e) => set("pageCount", e.target.value)} /></Field>
        <Field label="Language"><Input value={form.language} onChange={(e) => set("language", e.target.value)} /></Field>
        <Field label="Version number *"><Input value={form.versionNumber} onChange={(e) => set("versionNumber", e.target.value)} placeholder="e.g. v1" /></Field>
      </div>
      <Button size="sm" onClick={save} disabled={busy}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save title record
      </Button>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-muted-foreground mb-1">{label}</span>
      {children}
    </label>
  );
}