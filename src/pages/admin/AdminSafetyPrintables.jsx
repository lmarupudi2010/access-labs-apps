import React, { useEffect, useState } from "react";
import { Loader2, Star } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import SafetyPrintableAdminCard from "@/components/admin/safety/SafetyPrintableAdminCard";

// Admin for the Family Safety Printables: the four PDF variants per printable,
// the week's free printable (only ever one), and the real download counts per
// printable and per variant.
export default function AdminSafetyPrintables() {
  const { toast } = useToast();
  const [records, setRecords] = useState(null);
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState("");

  const load = async () => {
    const rows = await base44.entities.SafetyPrintable.list("-created_date", 200);
    setRecords(rows);
    return rows;
  };

  useEffect(() => {
    load().catch(() => setRecords([]));
  }, []);

  const weekly = (records || []).find((record) => record.is_weekly_free) || null;

  const makeWeekly = async (id) => {
    setBusy(true);
    try {
      // Only one printable may be flagged, so clear the current one first.
      await base44.entities.SafetyPrintable.updateMany(
        { is_weekly_free: true },
        { $set: { is_weekly_free: false } }
      );
      if (id) await base44.entities.SafetyPrintable.update(id, { is_weekly_free: true });
      await load();
      toast({
        title: id ? "This week's free printable updated" : "Weekly free printable cleared",
      });
    } catch {
      toast({ title: "Couldn't update that just now", variant: "destructive" });
    } finally {
      setBusy(false);
      setChoice("");
    }
  };

  const onSaved = (updated) => {
    setRecords((prev) => (prev || []).map((row) => (row.id === updated.id ? updated : row)));
    toast({ title: "Printable updated" });
  };

  if (records === null) {
    return (
      <div className="p-8 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading printables…
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-foreground">Safety Printables</h1>
        <p className="mt-1 text-muted-foreground">
          Upload the PDF versions, choose the week's free printable, and see what families are
          actually downloading.
        </p>
      </div>

      <div className="rounded-2xl bg-card border border-border p-5">
        <h2 className="flex items-center gap-2 font-bold text-foreground">
          <Star className="w-4 h-4 text-coral" /> This week's free printable
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {weekly
            ? `“${weekly.title}” is being offered for an email signup.`
            : "Nothing is flagged — the weekly module is hidden on the site."}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <select
            value={choice}
            onChange={(e) => setChoice(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-border bg-background focus:border-primary outline-none"
            aria-label="Choose this week's free printable"
          >
            <option value="">Choose a printable…</option>
            {records.map((record) => (
              <option key={record.id} value={record.id}>
                {record.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => makeWeekly(choice)}
            disabled={!choice || busy}
            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
          >
            Make it this week's free printable
          </button>
          <button
            type="button"
            onClick={() => makeWeekly(null)}
            disabled={busy || !weekly}
            className="px-4 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 disabled:opacity-60 transition-colors"
          >
            Clear
          </button>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          No safety printables yet.
        </div>
      ) : (
        <div className="space-y-5">
          {records.map((record) => (
            <SafetyPrintableAdminCard
              key={record.id}
              record={record}
              busy={busy}
              onSaved={onSaved}
              onMakeWeekly={makeWeekly}
            />
          ))}
        </div>
      )}
    </div>
  );
}