import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, Mail, School } from "lucide-react";

// Quote requests from the schools page, newest first: the school, its district,
// how many teachers it covers, the country and the purchase-order reference, so
// each one can be answered from the admin.
export default function AdminSchoolEnquiries() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    base44.entities.SchoolEnquiry.list("-created_date", 200)
      .then((r) => {
        if (!cancelled) setRows(r || []);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const po = (row) =>
    row.po_reference || (row.po_invoice_required ? "Invoice required, no reference yet" : "Not required");

  return (
    <div className="p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-foreground">School quote requests</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Every request sent from the schools page, newest first.
      </p>

      {loading ? (
        <div className="mt-6 rounded-2xl border border-border bg-card p-10 text-center soft-shadow">
          <Loader2 className="w-5 h-5 animate-spin inline text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          No quote requests yet.
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {rows.map((row) => (
            <li key={row.id} className="rounded-2xl border border-border bg-card p-4 soft-shadow sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-bold text-foreground">
                    <School className="w-4 h-4 shrink-0 text-primary" />
                    <span className="break-words">{row.school || "School not given"}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {row.created_date ? new Date(row.created_date).toLocaleString() : ""}
                    {row.source ? ` · from ${row.source}` : ""}
                  </p>
                </div>
                {row.email && (
                  <a
                    href={`mailto:${row.email}?subject=${encodeURIComponent(
                      `Your quote request for ${row.school || "your school"}`
                    )}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    <Mail className="w-4 h-4" /> Reply
                  </a>
                )}
              </div>

              <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["District", row.district || "Not given"],
                  ["Teachers", row.teacher_count || "Not given"],
                  ["Country", row.country || "Not given"],
                  ["Purchase order", po(row)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-border bg-background p-3">
                    <dt className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                      {label}
                    </dt>
                    <dd className="mt-1 font-semibold text-foreground break-words">{value}</dd>
                  </div>
                ))}
              </dl>

              <p className="mt-3 text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{row.name || "Contact"}</span>
                {row.email ? ` · ${row.email}` : ""}
                {row.class_size ? ` · ${row.class_size} children` : ""}
              </p>
              {row.message && (
                <p className="mt-2 whitespace-pre-line text-sm text-foreground/80">{row.message}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}