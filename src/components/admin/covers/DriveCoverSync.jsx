import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { CloudDownload, Loader2 } from "lucide-react";

// Pulls the corrected covers from Google Drive for every book still on the list,
// in batches, instead of uploading them one at a time. It reports the books Drive
// has no corrected cover for yet, so nothing is left silently behind.
export default function DriveCoverSync({ onChanged }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [leftovers, setLeftovers] = useState(null);
  const { toast } = useToast();

  const run = async () => {
    setBusy(true);
    setDone(0);
    setLeftovers(null);
    let total = 0;
    const noCover = new Set();
    const noFolder = new Set();
    try {
      for (let pass = 0; pass < 40; pass += 1) {
        const { data } = await base44.functions.invoke("applyDriveCovers", { limit: 10 });
        if (data && data.error) throw new Error(data.error);
        const applied = (data && data.applied) || [];
        total += applied.length;
        setDone(total);
        ((data && data.noDriveCover) || []).forEach((t) => noCover.add(t));
        ((data && data.notInDrive) || []).forEach((t) => noFolder.add(t));
        if (onChanged) onChanged();
        if (!applied.length || !data.remaining) break;
      }
      if (total) {
        toast({ title: `${total} covers replaced from Drive`, description: "The books now show their corrected artwork." });
      } else {
        toast({ title: "Nothing to pull from Drive", description: "No corrected cover art was found for the books on the list." });
      }
      setLeftovers({ noCover: [...noCover], noFolder: [...noFolder] });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "The Drive covers didn't come through",
        description: "Covers already replaced stay replaced. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const missing = leftovers ? [...leftovers.noCover, ...leftovers.noFolder] : [];

  return (
    <div className="mt-4">
      <Button onClick={run} disabled={busy} variant="default">
        {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CloudDownload className="w-4 h-4 mr-2" />}
        {busy ? `Getting covers from Drive… ${done} done` : "Get covers from Drive"}
      </Button>

      {leftovers && (
        <p className="mt-2 text-sm text-muted-foreground">
          {missing.length === 0
            ? "Every book on the list had a corrected cover in Drive."
            : `${missing.length} ${missing.length === 1 ? "book still needs" : "books still need"} a corrected cover uploaded to Drive.`}
        </p>
      )}

      {missing.length > 0 && (
        <details className="mt-2 rounded-xl border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold text-foreground">
            Books Drive has no corrected cover for
          </summary>
          <ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground space-y-1">
            {missing.map((title) => (
              <li key={title}>{title}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}