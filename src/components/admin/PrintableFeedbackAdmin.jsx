import React, { useEffect, useState } from "react";
import { format } from "date-fns";
import { Check, EyeOff, Loader2, RotateCcw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { StarDisplay } from "@/components/reviews/StarRating";

// Printable feedback is left by a parent through the public form under a sheet,
// with no account behind it, and appears on that sheet's page once it is
// approved here. It is its own record, so it sits beside the reviews list rather
// than inside it.
export default function PrintableFeedbackAdmin() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("pending");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let alive = true;
    base44.entities.PrintableFeedback.list("-created_date", 200)
      .then((list) => alive && setRows(list || []))
      .catch(() => alive && setRows([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const statusOf = (row) => row.status || "pending";
  const shown = rows.filter((row) => statusOf(row) === tab);

  const setStatus = async (row, status, message) => {
    setBusy(row.id);
    try {
      await base44.entities.PrintableFeedback.update(row.id, { status });
      setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, status } : item)));
      toast({ title: message });
    } catch {
      toast({ title: "Could not update this note", variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const tabBtn = (active) =>
    `px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
      active ? "bg-primary text-primary-foreground" : "bg-card border border-border text-foreground/70 hover:bg-muted"
    }`;

  return (
    <section className="mt-10">
      <div className="mb-4">
        <h2 className="text-xl font-extrabold text-foreground">Printable feedback</h2>
        <p className="text-muted-foreground">
          The notes parents leave under a printable. Approve one to show it on that sheet's page, or hide it to
          keep it off the site without deleting it.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {["pending", "approved", "hidden"].map((key) => (
          <button key={key} type="button" onClick={() => setTab(key)} className={tabBtn(tab === key)}>
            {key.charAt(0).toUpperCase() + key.slice(1)} ({rows.filter((row) => statusOf(row) === key).length})
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-card border border-border soft-shadow overflow-hidden">
        {loading ? (
          <div className="p-10 text-center">
            <Loader2 className="w-5 h-5 animate-spin inline text-muted-foreground" />
          </div>
        ) : shown.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">No {tab} printable feedback.</div>
        ) : (
          <ul className="divide-y divide-border">
            {shown.map((row) => (
              <li key={row.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StarDisplay value={Number(row.rating) || 0} />
                      <span className="text-sm font-semibold text-foreground">{row.name || "A parent"}</span>
                      <span className="text-xs text-muted-foreground">on {row.printableTitle || "a printable"}</span>
                    </div>
                    {row.created_date && (
                      <div className="mt-1 text-xs text-muted-foreground">
                        {format(new Date(row.created_date), "MMM d, yyyy")}
                      </div>
                    )}
                    {row.howUsed && (
                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground/85 whitespace-pre-wrap">
                        {row.howUsed}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {tab !== "approved" && (
                      <button
                        type="button"
                        disabled={busy === row.id}
                        onClick={() => setStatus(row, "approved", "Feedback approved")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                    )}
                    {tab !== "hidden" && (
                      <button
                        type="button"
                        disabled={busy === row.id}
                        onClick={() => setStatus(row, "hidden", "Feedback hidden")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-card border border-border text-foreground/70 hover:bg-muted disabled:opacity-60"
                      >
                        <EyeOff className="w-3.5 h-3.5" /> Hide
                      </button>
                    )}
                    {tab !== "pending" && (
                      <button
                        type="button"
                        disabled={busy === row.id}
                        onClick={() => setStatus(row, "pending", "Moved back to pending")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-card border border-border text-foreground/70 hover:bg-muted disabled:opacity-60"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Pending
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}