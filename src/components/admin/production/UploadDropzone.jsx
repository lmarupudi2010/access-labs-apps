import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Upload, Loader2 } from "lucide-react";

export default function UploadDropzone({ bookId, stage, onDone }) {
  const { toast } = useToast();
  const [file, setFile] = useState(null);
  const [version, setVersion] = useState("");
  const [timingsText, setTimingsText] = useState("");
  const [busy, setBusy] = useState(false);

  const handleUpload = async () => {
    if (!file) {
      toast({ title: "Choose a file first", variant: "destructive" });
      return;
    }
    if (!version.trim()) {
      toast({ title: "Version number is required", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      let timings;
      if (stage === "ReadAlong" && timingsText.trim()) {
        try {
          timings = JSON.parse(timingsText);
        } catch {
          toast({ title: "Timings JSON is invalid", variant: "destructive" });
          setBusy(false);
          return;
        }
      }
      const res = await base44.functions.invoke("uploadProductionFile", {
        bookId,
        stage,
        fileName: file.name,
        fileUri: file_uri,
        version: version.trim(),
        timings,
      });
      const fails = (res.data?.checks || []).filter((c) => c.result === "fail").length;
      toast({
        title: fails ? `Uploaded — ${fails} preflight issue(s)` : "Uploaded — preflight passed",
        description: res.data?.status,
        variant: fails ? "destructive" : "default",
      });
      setFile(null);
      setVersion("");
      setTimingsText("");
      onDone?.();
    } catch (e) {
      toast({ title: "Upload failed", description: e.response?.data?.error || e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-dashed border-border p-4 bg-background/60 space-y-3">
      <div className="font-semibold text-sm">Upload {stage} file</div>
      <div className="flex flex-col md:flex-row gap-2">
        <input
          type="file"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="text-sm flex-1 file:mr-3 file:rounded-md file:border-0 file:bg-primary file:text-primary-foreground file:px-3 file:py-1.5"
        />
        <Input
          placeholder="Version (required)"
          value={version}
          onChange={(e) => setVersion(e.target.value)}
          className="md:w-44"
        />
      </div>
      {stage === "ReadAlong" && (
        <textarea
          placeholder='ReadAlong_Timings JSON — e.g. [{"page":1,"start":0,"end":2.4}, ...]'
          value={timingsText}
          onChange={(e) => setTimingsText(e.target.value)}
          className="w-full rounded-md border border-input p-2 text-sm font-mono"
          rows={3}
        />
      )}
      <Button onClick={handleUpload} disabled={busy} size="sm">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        Upload & run preflight
      </Button>
      {file && <div className="text-xs text-muted-foreground">{file.name}</div>}
    </div>
  );
}