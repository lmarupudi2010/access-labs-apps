import React, { useEffect, useMemo, useState } from "react";
import { Download, Search, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { toCsv, downloadCsv } from "@/lib/csv";
import { bandLabel } from "@/lib/ageBands";
import { useAuth } from "@/lib/AuthContext";

// Admin: newsletter subscribers with band, source, tags and stage, plus a CSV
// export. Read access is admin-only at the entity level, so this page simply
// renders what the current admin may see — and it is reachable only inside the
// admin layout.
const STATE_LABELS = {
  pending: "Waiting to confirm",
  confirmed: "Confirmed",
  unsubscribed: "Unsubscribed",
};

function stageLabel(stage) {
  if (!stage) return "—";
  const match = String(stage).match(/^day_(\d+)$/);
  return match ? `Day ${match[1]}` : stage;
}

function day(value) {
  return value ? new Date(value).toLocaleDateString() : "—";
}

export default function AdminSubscribers() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    (async () => {
      const data = await base44.entities.NewsletterSubscriber.list("-created_date", 500).catch(() => []);
      setRows(data || []);
      setLoading(false);
    })();
  }, [isAdmin]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.email, r.age_band, bandLabel(r.age_band), r.source, (r.tags || []).join(" ")]
        .some((v) => String(v || "").toLowerCase().includes(q))
    );
  }, [rows, query]);

  const exportCsv = () => {
    const csv = toCsv(filtered, [
      { key: "email", label: "Email" },
      { key: "age_band", label: "Age band", value: (r) => (r.age_band ? bandLabel(r.age_band) : "Not given") },
      { key: "source", label: "Source" },
      { key: "tags", label: "Tags", value: (r) => (r.tags || []).join(" ") },
      { key: "sequence_stage", label: "Sequence stage" },
      {
        key: "double_opt_in",
        label: "Double opt-in",
        value: (r) => r.double_opt_in || r.status || "",
      },
      { key: "consent_at", label: "Consent given" },
      { key: "confirmed_at", label: "Confirmed" },
      { key: "unsubscribed_at", label: "Unsubscribed" },
      { key: "created_date", label: "Signed up" },
    ]);
    downloadCsv(`subscribers-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  // The entity already refuses non-admin reads; this keeps the page itself shut
  // to anyone who is not an admin, so no visitor ever sees the list.
  if (!isAdmin) {
    return (
      <div className="p-8">
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
          <p className="font-semibold text-foreground">Admins only</p>
          <p className="mt-1 text-muted-foreground">The subscriber list is not available on this account.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground mb-1">Subscribers</h1>
          <p className="text-muted-foreground">
            {loading
              ? "Loading…"
              : `${rows.length} ${rows.length === 1 ? "subscriber" : "subscribers"} · email address plus an optional age band, always with consent`}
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
          placeholder="Filter by email, band, source or tag…"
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
                <th className="px-5 py-3 font-semibold">Band</th>
                <th className="px-5 py-3 font-semibold">Source</th>
                <th className="px-5 py-3 font-semibold">Tags</th>
                <th className="px-5 py-3 font-semibold">Stage</th>
                <th className="px-5 py-3 font-semibold">Double opt-in</th>
                <th className="px-5 py-3 font-semibold">Signed up</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-border align-top">
                  <td className="px-5 py-3 font-medium text-foreground">{r.email}</td>
                  <td className="px-5 py-3 text-muted-foreground">
                    {r.age_band ? bandLabel(r.age_band) : "—"}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{r.source || "—"}</td>
                  <td className="px-5 py-3">
                    <span className="flex max-w-[16rem] flex-wrap gap-1">
                      {(r.tags || []).length === 0 ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        (r.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary"
                          >
                            {tag}
                          </span>
                        ))
                      )}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{stageLabel(r.sequence_stage)}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        (r.double_opt_in || r.status) === "confirmed"
                          ? "bg-primary/10 text-primary"
                          : (r.double_opt_in || r.status) === "unsubscribed"
                            ? "bg-muted text-muted-foreground"
                            : "bg-accent/20 text-accent-foreground"
                      }`}
                    >
                      {STATE_LABELS[r.double_opt_in || r.status] || "—"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{day(r.created_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}