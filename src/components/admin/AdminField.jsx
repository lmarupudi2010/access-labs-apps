import React, { useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { hasText } from "@/lib/homeUtils";
import "react-quill-new/dist/quill.snow.css";

const ReactQuill = React.lazy(() => import("react-quill-new"));

export default function AdminField({ field, value, onChange, error }) {
  const [uploading, setUploading] = useState(false);
  const [pendingUrl, setPendingUrl] = useState("");
  const id = `f-${field.name}`;

  const upload = async (file) => {
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      onChange(file_url);
    } catch (e) {
      onChange("");
    } finally {
      setUploading(false);
    }
  };

  // Private upload: the stored reference only ever leaves the server as a short-lived signed
  // link, which is what a paid download needs.
  const uploadPrivate = async (file) => {
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      onChange(file_uri);
    } catch (e) {
      onChange("");
    } finally {
      setUploading(false);
    }
  };

  const uploadGallery = async (file) => {
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      onChange([...(Array.isArray(value) ? value : []), file_url]);
    } catch (e) {
      // ignore
    } finally {
      setUploading(false);
    }
  };

  const labelEl = (
    <Label htmlFor={id} className="text-sm font-medium text-foreground">
      {field.label}
      {field.required && <span className="text-destructive"> *</span>}
    </Label>
  );
  const errorEl = error ? <p className="mt-1 text-sm text-destructive">{error}</p> : null;
  const helperEl = field.helper ? <p className="mt-1 text-xs text-muted-foreground">{field.helper}</p> : null;

  switch (field.type) {
    case "textarea":
      return (
        <div>
          {labelEl}
          <Textarea id={id} value={value || ""} onChange={(e) => onChange(e.target.value)} rows={4} className="mt-1.5" />
          {helperEl}
          {errorEl}
        </div>
      );
    case "number":
      return (
        <div>
          {labelEl}
          <Input
            id={id}
            type="number"
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
            className="mt-1.5"
          />
          {helperEl}
          {errorEl}
        </div>
      );
    case "boolean":
      return (
        <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3.5">
          <div>
            {labelEl}
            {field.helper && <p className="text-xs text-muted-foreground mt-0.5">{field.helper}</p>}
          </div>
          <Switch checked={!!value} onCheckedChange={onChange} />
        </div>
      );
    case "select":
      return (
        <div>
          {labelEl}
          <Select value={value || ""} onValueChange={onChange}>
            <SelectTrigger id={id} className="mt-1.5">
              <SelectValue placeholder="Select..." />
            </SelectTrigger>
            <SelectContent>
              {field.options.map((o) => (
                <SelectItem key={o} value={o}>
                  {o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errorEl}
        </div>
      );
    case "date":
      return (
        <div>
          {labelEl}
          <Input id={id} type="date" value={value || ""} onChange={(e) => onChange(e.target.value)} className="mt-1.5" />
          {errorEl}
        </div>
      );
    case "image":
      return (
        <div>
          {labelEl}
          {value && <img src={value} alt="" className="mt-1.5 h-24 rounded-lg object-cover border border-border" />}
          <div className="mt-1.5 flex gap-2">
            <Input value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder="Image URL" />
            <label className="shrink-0 inline-flex items-center gap-2 px-3 rounded-xl border border-border bg-card text-sm font-medium cursor-pointer hover:bg-muted">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Upload
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload(f);
                }}
              />
            </label>
          </div>
          {errorEl}
        </div>
      );
    case "file":
      return (
        <div>
          {labelEl}
          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold cursor-pointer hover:bg-primary/90">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {hasText(value) ? "Replace file" : "Upload PDF"}
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload(f);
                }}
              />
            </label>
            {hasText(value) && (
              <a href={value} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline truncate max-w-xs">
                {value.split("/").pop()}
              </a>
            )}
          </div>
          {helperEl}
          {errorEl}
        </div>
      );
    case "privateFile":
      return (
        <div>
          {labelEl}
          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold cursor-pointer hover:bg-primary/90">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {hasText(value) ? "Replace file" : "Upload file"}
              <input
                type="file"
                accept=".pdf,.zip,application/pdf,application/zip"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadPrivate(f);
                }}
              />
            </label>
            {hasText(value) && (
              <>
                <span className="text-sm text-muted-foreground truncate max-w-xs">{value.split("/").pop()}</span>
                <button
                  type="button"
                  onClick={() => onChange("")}
                  className="shrink-0 px-3 py-2 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted"
                >
                  Remove
                </button>
              </>
            )}
          </div>
          {helperEl}
          {errorEl}
        </div>
      );
    case "rich":
      return (
        <div>
          {labelEl}
          <div className="mt-1.5 bg-card">
            <React.Suspense fallback={<div className="p-4 text-sm text-muted-foreground">Loading editor…</div>}>
              <ReactQuill theme="snow" value={value || ""} onChange={onChange} />
            </React.Suspense>
          </div>
          {errorEl}
        </div>
      );
    case "gallery": {
      const arr = Array.isArray(value) ? value : [];
      const addPending = () => {
        if (hasText(pendingUrl)) {
          onChange([...arr, pendingUrl.trim()]);
          setPendingUrl("");
        }
      };
      return (
        <div>
          {labelEl}
          {helperEl}
          <div className="mt-1.5 space-y-2">
            {arr.map((url, i) => (
              <div key={i} className="flex items-center gap-2">
                <img src={url} alt="" className="h-16 w-16 rounded-lg object-cover border border-border shrink-0" />
                <Input
                  value={url}
                  onChange={(e) => onChange(arr.map((u, idx) => (idx === i ? e.target.value : u)))}
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={() => onChange(arr.filter((_, idx) => idx !== i))}
                  className="shrink-0 px-3 py-2 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <Input value={pendingUrl} onChange={(e) => setPendingUrl(e.target.value)} placeholder="Paste image URL" />
            <button
              type="button"
              onClick={addPending}
              className="shrink-0 px-3 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted"
            >
              Add
            </button>
            <label className="shrink-0 inline-flex items-center gap-2 px-3 rounded-xl border border-border bg-card text-sm font-medium cursor-pointer hover:bg-muted">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Upload
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadGallery(f);
                }}
              />
            </label>
          </div>
          {errorEl}
        </div>
      );
    }
    default:
      return (
        <div>
          {labelEl}
          <Input
            id={id}
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            className="mt-1.5"
            placeholder={field.placeholder}
            list={field.suggestions ? `${id}-suggestions` : undefined}
          />
          {/* Suggestions are offered, not enforced: a value typed another way
              is kept as it is. */}
          {field.suggestions && (
            <datalist id={`${id}-suggestions`}>
              {field.suggestions.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          )}
          {helperEl}
          {errorEl}
        </div>
      );
  }
}