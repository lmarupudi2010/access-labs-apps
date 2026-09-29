import React, { useEffect, useState } from "react";
import { Download, Loader2, Mail } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { format } from "date-fns";
import { downloadCsv, toCsv } from "@/lib/csv";

const COLUMNS = [
  { label: "Email", value: (s) => s.email },
  { label: "First name", value: (s) => s.first_name || "" },
  { label: "Role", value: (s) => s.role || "" },
  { label: "Age range", value: (s) => s.child_age_range || "" },
  { label: "Consent", value: (s) => (s.consent ? "yes" : "no") },
  { label: "Subscribed", value: (s) => (s.created_date ? String(s.created_date).slice(0, 10) : "") },
];

// Newsletter subscribers: the full list with a CSV export. Admin-only data —
// the entity's read rule restricts it to admins server-side.
export default function SubscribersTable() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await base44.entities.NewsletterSubscriber.list("-created_date", 1000).catch(() => []);
      if (!cancelled) {
        setRows(list || []);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const exportCsv = () => {
    downloadCsv(`access-labs-subscribers-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows, COLUMNS));
  };

  return (
    <section className="rounded-2xl bg-card border border-border soft-shadow overflow-hidden">
      <div className="flex items-center justify-between gap-4 p-5 border-b border-border">
        <div>
          <h2 className="text-lg font-extrabold text-foreground">Newsletter subscribers</h2>
          <p className="text-sm text-muted-foreground">
            {loading ? "Loading…" : `${rows.length} ${rows.length === 1 ? "family" : "families"} on the list`}
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={loading || rows.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {loading ? (
        <div className="p-10 text-center">
          <Loader2 className="w-5 h-5 animate-spin inline text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <div className="p-10 text-center text-muted-foreground">
          <Mail className="w-8 h-8 mx-auto mb-3 opacity-40" strokeWidth={1.5} />
          No subscribers yet. Signups from the weekly free printable land here.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c.label} className="text-left font-semibold px-4 py-3 whitespace-nowrap">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium text-foreground">{s.email}</td>
                  <td className="px-4 py-3">{s.first_name || "—"}</td>
                  <td className="px-4 py-3 capitalize">{s.role || "—"}</td>
                  <td className="px-4 py-3">{s.child_age_range || "—"}</td>
                  <td className="px-4 py-3">{s.consent ? "Yes" : "No"}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {s.created_date ? format(new Date(s.created_date), "MMM d, yyyy") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}