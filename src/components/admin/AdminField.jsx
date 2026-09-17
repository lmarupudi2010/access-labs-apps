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
    default:
      return (
        <div>
          {labelEl}
          <Input id={id} value={value || ""} onChange={(e) => onChange(e.target.value)} className="mt-1.5" placeholder={field.placeholder} />
          {helperEl}
          {errorEl}
        </div>
      );
  }
}