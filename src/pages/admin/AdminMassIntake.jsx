import React, { useRef, useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Upload, Loader2, PackagePlus } from "lucide-react";
import MassIntakeRow from "@/components/admin/intake/MassIntakeRow";
import { titleFromFileName, intakePdfFile, publishIntakenBook } from "@/lib/massIntake";
import { PDF_MAX_MB } from "@/lib/pdfExtract";

const LANGS = [
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "hi", label: "Hindi" },
  { value: "te", label: "Telugu" },
];

let nextId = 1;

// Mass intake: add a whole folder's worth of story PDFs at once. Each file
// becomes its own book through the same pipeline as the single PDF importer,
// and the batch can be published in one go as it finishes.
export default function AdminMassIntake() {
  const { toast } = useToast();
  const fileRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [settings, setSettings] = useState({
    author: "Rao Marupudi",
    language: "en",
    ageRange: "",
    price: "",
    subscriptionEligible: true,
    autoPublish: false,
  });
  const [running, setRunning] = useState(false);

  const set = (key, value) => setSettings((s) => ({ ...s, [key]: value }));
  const update = (id, patch) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const addFiles = (fileList) => {
    const accepted = [];
    for (const file of Array.from(fileList || [])) {
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
      if (!isPdf) {
        toast({ title: "Skipped a file", description: `${file.name} is not a PDF.` });
        continue;
      }
      if (file.size > PDF_MAX_MB * 1024 * 1024) {
        toast({
          title: "Skipped a file",
          description: `${file.name} is larger than ${PDF_MAX_MB} MB.`,
          variant: "destructive",
        });
        continue;
      }
      accepted.push({
        id: nextId++,
        file,
        title: titleFromFileName(file.name),
        status: "queued",
        pages: 0,
        bookId: "",
        error: "",
      });
    }
    if (accepted.length) {
      setRows((rs) => {
        const seen = new Set(rs.map((r) => `${r.file.name}:${r.file.size}`));
        return [...rs, ...accepted.filter((r) => !seen.has(`${r.file.name}:${r.file.size}`))];
      });
    }
  };

  const runIntake = async () => {
    const queued = rows.filter((r) => r.status === "queued");
    if (!queued.length) {
      toast({ title: "Nothing to import", description: "Add PDF files first." });
      return;
    }
    setRunning(true);
    let done = 0;
    let failed = 0;
    let published = 0;

    for (const row of queued) {
      update(row.id, { status: "uploading", error: "" });
      const result = await intakePdfFile(row.file, { ...settings, title: row.title }, (stage) =>
        update(row.id, { status: stage })
      );
      if (result.error) {
        failed += 1;
        update(row.id, { status: "failed", error: result.error });
        continue;
      }
      done += 1;
      if (settings.autoPublish) {
        try {
          await publishIntakenBook(result.bookId);
          published += 1;
          update(row.id, { status: "published", bookId: result.bookId, pages: result.total });
        } catch (e) {
          update(row.id, {
            status: "review",
            bookId: result.bookId,
            pages: result.total,
            error: `Imported, but publishing failed: ${e.message}`,
          });
        }
      } else {
        update(row.id, { status: "review", bookId: result.bookId, pages: result.total });
      }
    }

    setRunning(false);
    toast({
      title: "Intake finished",
      description: `${done} imported${published ? ` · ${published} published` : ""}${failed ? ` · ${failed} failed` : ""}`,
      variant: failed ? "destructive" : "default",
    });
  };

  const publishRow = async (row) => {
    try {
      await publishIntakenBook(row.bookId);
      update(row.id, { status: "published", error: "" });
      toast({ title: "Published", description: row.title });
    } catch (e) {
      toast({ title: "Publish failed", description: e.message, variant: "destructive" });
    }
  };

  const publishAll = async () => {
    const ready = rows.filter((r) => r.status === "review" && r.bookId);
    if (!ready.length) return;
    setRunning(true);
    let count = 0;
    for (const row of ready) {
      try {
        await publishIntakenBook(row.bookId);
        update(row.id, { status: "published", error: "" });
        count += 1;
      } catch (e) {
        update(row.id, { error: `Publishing failed: ${e.message}` });
      }
    }
    setRunning(false);
    toast({
      title: "Published",
      description: `${count} book${count === 1 ? "" : "s"} are live.`,
    });
  };

  const queuedCount = rows.filter((r) => r.status === "queued").length;
  const reviewCount = rows.filter((r) => r.status === "review").length;

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <PackagePlus className="w-6 h-6 text-primary" /> Mass Intake
        </h1>
        <p className="text-muted-foreground">
          Add many story PDFs from your computer at once. Each file becomes its own book, with its
          pages extracted and ready to publish.
        </p>
      </header>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!running) addFiles(e.dataTransfer.files);
        }}
        className="rounded-2xl border-2 border-dashed border-border bg-card p-6 text-center"
      >
        <Upload className="w-7 h-7 mx-auto text-muted-foreground" />
        <p className="mt-2 text-sm font-semibold text-foreground">Drop PDF files here</p>
        <p className="text-xs text-muted-foreground">
          Or choose them from your computer · one PDF per book · max {PDF_MAX_MB} MB each
        </p>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={running}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          <Upload className="w-4 h-4" /> Choose PDF files
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-bold text-foreground mb-4">Applies to every book in this batch</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="mi-author">Author</Label>
            <Input id="mi-author" value={settings.author} onChange={(e) => set("author", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mi-lang">Language</Label>
            <select
              id="mi-lang"
              value={settings.language}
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
            <Label htmlFor="mi-age">Age group</Label>
            <Input
              id="mi-age"
              value={settings.ageRange}
              onChange={(e) => set("ageRange", e.target.value)}
              placeholder="4–8"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mi-price">Price</Label>
            <Input
              id="mi-price"
              type="number"
              min="0"
              step="0.01"
              value={settings.price}
              onChange={(e) => set("price", e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <div>
              <div className="text-sm font-medium">Subscription required</div>
              <div className="text-xs text-muted-foreground">
                Members read with their plan; otherwise the price above applies.
              </div>
            </div>
            <Switch
              checked={settings.subscriptionEligible}
              onCheckedChange={(v) => set("subscriptionEligible", v)}
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <div>
              <div className="text-sm font-medium">Publish each book as it imports</div>
              <div className="text-xs text-muted-foreground">
                Off leaves every book in review so you can check the pages first.
              </div>
            </div>
            <Switch checked={settings.autoPublish} onCheckedChange={(v) => set("autoPublish", v)} />
          </div>
        </div>
      </section>

      {rows.length > 0 && (
        <section className="mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-foreground">
              {rows.length} file{rows.length === 1 ? "" : "s"} in this batch
            </h2>
            <button
              type="button"
              onClick={runIntake}
              disabled={running || queuedCount === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {running ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Import {queuedCount} file{queuedCount === 1 ? "" : "s"}
            </button>
          </div>

          <div className="space-y-2">
            {rows.map((row) => (
              <MassIntakeRow
                key={row.id}
                row={row}
                disabled={running}
                onTitleChange={(title) => update(row.id, { title })}
                onRemove={() => setRows((rs) => rs.filter((r) => r.id !== row.id))}
                onPublish={() => publishRow(row)}
              />
            ))}
          </div>

          {reviewCount > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={publishAll}
                disabled={running}
                className="inline-flex items-center gap-2 rounded-lg bg-coral px-4 py-2 text-sm font-semibold text-coral-foreground disabled:opacity-60"
              >
                Publish all imported ({reviewCount})
              </button>
              <span className="text-xs text-muted-foreground">
                Publishing makes each book live with its pages.
              </span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}