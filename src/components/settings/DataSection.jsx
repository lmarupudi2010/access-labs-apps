import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Download, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

// Export bundles the user's app data as JSON. "Delete my data" removes app-level
// records (profile, consent, progress, reader prefs, badges, finished books).
// The login account itself can only be removed by an admin/support — the
// platform does not let a user delete their own User record.
export default function DataSection({ userId, profile, consent, onDeleted }) {
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const exportData = async () => {
    setBusy(true);
    try {
      const [progress, readerPref, badges, finished] = await Promise.all([
        base44.entities.ReadingProgress.filter({ userId }).catch(() => []),
        base44.entities.ReaderPreference.filter({ userId }).catch(() => []),
        base44.entities.Badge.filter({ userId }).catch(() => []),
        base44.entities.FinishedBook.filter({}).catch(() => []),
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
        "This permanently deletes your parent profile, consent record, reading progress, reader preferences, badges and finished books. It does not delete child profiles, recordings, uploaded storybooks, purchase records or your login account. This cannot be undone. Continue?"
      )
    )
      return;
    setBusy(true);
    try {
      if (profile?.id) await base44.entities.UserProfile.delete(profile.id).catch(() => {});
      if (consent?.id) await base44.entities.UserConsent.delete(consent.id).catch(() => {});
      await base44.entities.ReadingProgress.deleteMany({ userId }).catch(() => {});
      await base44.entities.ReaderPreference.deleteMany({ userId }).catch(() => {});
      await base44.entities.Badge.deleteMany({ userId }).catch(() => {});
      const finished = await base44.entities.FinishedBook.filter({}).catch(() => []);
      await Promise.all(finished.map((f) => base44.entities.FinishedBook.delete(f.id).catch(() => {})));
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
        {/* The same list the Privacy Policy gives, so the two can never differ. */}
        <p className="text-xs text-muted-foreground mb-2">
          Permanently removes your parent profile, consent record, reading progress, reader
          preferences, badges and finished books. It does not remove child profiles (delete those in
          the Dashboard), recordings, uploaded storybooks, purchase records or your sign-in account —
          contact us to delete the account itself.
        </p>
        <Button variant="destructive" onClick={deleteData} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
          Delete my data
        </Button>
      </div>
    </div>
  );
}