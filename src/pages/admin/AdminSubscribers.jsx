import React, { useEffect, useMemo, useState } from "react";
import { Download, Search, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { toCsv, downloadCsv } from "@/lib/csv";

// Admin: newsletter subscribers, with CSV export. Read access is admin-only at
// the entity level, so this page simply renders what the current admin may see.
export default function AdminSubscribers() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    (async () => {
      const data = await base44.entities.NewsletterSubscriber.list("-created_date", 500).catch(() => []);
      setRows(data || []);
      setLoading(false);
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.email, r.first_name, r.role].some((v) => String(v || "").toLowerCase().includes(q))
    );
  }, [rows, query]);

  const exportCsv = () => {
    const csv = toCsv(filtered, [
      { key: "email", label: "Email" },
      { key: "first_name", label: "First name" },
      { key: "role", label: "Role" },
      { key: "consent", label: "Consent", value: (r) => (r.consent ? "yes" : "no") },
      { key: "created_date", label: "Signed up" },
    ]);
    downloadCsv(`subscribers-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground mb-1">Subscribers</h1>
          <p className="text-muted-foreground">
            {loading ? "Loading…" : `${rows.length} ${rows.length === 1 ? "subscriber" : "subscribers"} · email address only, always with consent`}
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-50 transition-colors"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="relative mb-5 max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by email, name or role…"
          aria-label="Filter subscribers"
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-card focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {loading ? (
        <div className="h-40 rounded-2xl bg-muted animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
          <Users className="w-10 h-10 mx-auto text-muted-foreground/40" strokeWidth={1.5} />
          <p className="mt-4 text-muted-foreground">
            {rows.length === 0 ? "No subscribers yet." : "No subscribers match that filter."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-semibold">Email</th>
                <th className="px-5 py-3 font-semibold">Name</th>
                <th className="px-5 py-3 font-semibold">Role</th>
                <th className="px-5 py-3 font-semibold">Consent</th>
                <th className="px-5 py-3 font-semibold">Signed up</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-5 py-3 font-medium text-foreground">{r.email}</td>
                  <td className="px-5 py-3 text-muted-foreground">{r.first_name || "—"}</td>
                  <td className="px-5 py-3 text-muted-foreground">{r.role || "—"}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        r.consent ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {r.consent ? "yes" : "no"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">
                    {r.created_date ? new Date(r.created_date).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}