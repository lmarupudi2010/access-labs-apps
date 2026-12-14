import React, { useEffect, useState } from "react";
import { Loader2, Save, ExternalLink, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PICTURE_BOOK_FILES, PICTURE_BOOK_STATUS_OPTIONS } from "@/lib/pictureBooks";

// The editable Version 2 card. It only ever sends the seven files and the status
// to the server, which records one history row per field that actually changed.
export default function VersionEditor({ version, onSave }) {
  const [status, setStatus] = useState(version.status || "draft");
  const [files, setFiles] = useState({ ...(version.files || {}) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const signature = `${version.id}|${version.status}|${JSON.stringify(version.files || {})}`;

  useEffect(() => {
    setStatus(version.status || "draft");
    setFiles({ ...(version.files || {}) });
    setError("");
    setSaved(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const setFile = (key, value) => setFiles((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSaved(false);
    setSaving(true);
    try {
      await onSave({ status, files });
      setSaved(true);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Could not save this version.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-extrabold text-foreground">Version 2 · Live</h3>
          <p className="text-xs text-muted-foreground">
            This is the edition readers see. Every change is recorded in the history below.
          </p>
        </div>
        <div className="min-w-[11rem]">
          <Label htmlFor="pb-status" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Status
          </Label>
          <select
            id="pb-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {PICTURE_BOOK_STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option.charAt(0).toUpperCase() + option.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-4">
        {PICTURE_BOOK_FILES.map(({ key, label }) => {
          const value = String(files[key] || "");
          return (
            <div key={key} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor={`pb-${key}`} className="text-sm font-semibold text-foreground">
                  {label}
                </Label>
                {value ? (
                  <a
                    href={value}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Open current file
                  </a>
                ) : null}
              </div>
              <Input
                id={`pb-${key}`}
                type="url"
                inputMode="url"
                placeholder="https://…"
                value={value}
                onChange={(event) => setFile(key, event.target.value)}
                className="font-mono text-xs"
              />
            </div>
          );
        })}
      </div>

      {error ? (
        <p className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">{error}</p>
      ) : null}
      {saved ? (
        <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Saved.
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving} className="rounded-xl">
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Saving…
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" aria-hidden="true" /> Save Version 2
            </>
          )}
        </Button>
        <span className="text-xs text-muted-foreground">
          Updated {version.updated_at ? new Date(version.updated_at).toLocaleString() : "—"}
        </span>
      </div>
    </form>
  );
}