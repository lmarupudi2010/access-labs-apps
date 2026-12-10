import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Download, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import DeleteSummary from "@/components/settings/DeleteSummary";

// Export bundles the user's app data as JSON. "Delete my data" removes every
// record the account owns, server-side (see the deleteMyData function), and
// then shows what went and what was kept. The login account itself can only be
// removed by an admin/support — the platform does not let a user delete their
// own User record.
export default function DataSection({ userId, profile, consent, onDeleted }) {
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState(null);
  const { toast } = useToast();

  const exportData = async () => {
    setBusy(true);
    try {
      const [progress, readerPref, badges, finished] = await Promise.all([
        base44.entities.ReadingProgress.filter({ userId }).catch(() => []),
        base44.entities.ReaderPreference.filter({ userId }).catch(() => []),
        base44.entities.Badge.filter({ userId }).catch(() => []),
        base44.entities.FinishedBook.filter({ created_by_id: userId }).catch(() => []),
      ]);
      const bundle = { profile, consent, readingProgress: progress, readerPreference: readerPref, badges, finishedBooks: finished };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "my-access-labs-data.json";
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "Data exported" });
    } catch {
      toast({ title: "Export failed", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const deleteData = async () => {
    if (
      !window.confirm(
        "This removes every record your account owns: your parent profile and consent record, your child reading profiles and everything recorded against them, badges, favourites, reading activity, discussion answers, quiz results, your recordings, the storybooks you uploaded and their pages, saved printables, sick-day plans, the reviews you wrote, your email sign-ups and your parent-zone PIN. Purchase, payment and membership records are kept for tax and accounting. This cannot be undone. Continue?"
      )
    )
      return;
    setBusy(true);
    try {
      const res = await base44.functions.invoke("deleteMyData", { confirm: true });
      setSummary(res?.data || { deleted: [], kept: [] });
      toast({ title: "Your data has been deleted" });
      onDeleted?.();
    } catch {
      toast({ title: "Could not delete all data", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground mb-2">Download a copy of your profile, preferences, consents, reading progress, badges, and finished books.</p>
        <Button variant="outline" onClick={exportData} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
          Export my data
        </Button>
      </div>
      <div className="pt-4 border-t border-border">
        <p className="text-sm text-destructive font-medium mb-1">Delete my data</p>
        {summary ? (
          <DeleteSummary summary={summary} />
        ) : (
          <>
            {/* The same list the Privacy Policy gives, so the two can never differ. */}
            <p className="text-xs text-muted-foreground mb-2">
              Removes every record your account owns: your parent profile and consent record, child
              reading profiles and their history, badges, favourites, reading activity, discussion
              answers, quiz results, your recordings, the storybooks you uploaded and their pages,
              saved printables, sick-day plans, reviews you wrote, email sign-ups and your
              parent-zone PIN. Purchase, payment and membership records are kept for tax and
              accounting, and your sign-in account stays open.
            </p>
            <Button variant="destructive" onClick={deleteData} disabled={busy}>
              {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Delete my data
            </Button>
          </>
        )}
      </div>
    </div>
  );
}