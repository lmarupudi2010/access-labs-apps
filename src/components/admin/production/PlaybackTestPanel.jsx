import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Play } from "lucide-react";

// ReadAlong playback test panel — plays the master narration (primary file).
export default function PlaybackTestPanel({ bookId, onAdvanced }) {
  const { toast } = useToast();
  const [url, setUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const r = await base44.functions.invoke("getProductionFileUrl", { bookId, stage: "ReadAlong", fileKind: "primary" });
        if (active) setUrl(r.data?.signed_url || null);
      } catch {
        if (active) setUrl(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [bookId]);

  const markTested = async () => {
    setBusy(true);
    try {
      await base44.functions.invoke("recordStageApproval", { bookId, stage: "ReadAlong", action: "submit" });
      toast({ title: "Marked under review" });
      onAdvanced?.();
    } catch (e) {
      toast({ title: "Failed", description: e.response?.data?.error || e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loader2 className="w-4 h-4 animate-spin" />;
  if (!url) return <p className="text-sm text-muted-foreground">Upload a Narration_Master file to test playback.</p>;
  return (
    <div className="space-y-3">
      <audio controls src={url} className="w-full" />
      <ul className="text-xs text-muted-foreground list-disc pl-5 space-y-0.5">
        <li>Play / pause / replay</li>
        <li>Next / previous page</li>
        <li>Narration speed</li>
        <li>Final-page completion</li>
      </ul>
      <Button size="sm" variant="outline" onClick={markTested} disabled={busy}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} Submit for review
      </Button>
    </div>
  );
}