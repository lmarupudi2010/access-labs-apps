import React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const pct = (n) => `${((n || 0) * 100).toFixed(1)}%`;
const pos = (n) => (n ? n.toFixed(1) : "—");

// One ranked list from Search Console. `pathOnly` shortens page URLs to their
// path so the table stays readable.
export default function SearchRowsTable({ title, subtitle, rows, pathOnly }) {
  return (
    <section className="bg-card border border-border rounded-2xl soft-shadow overflow-hidden">
      <div className="px-5 py-4 border-b border-border">
        <h2 className="font-bold text-foreground">{title}</h2>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>

      {rows.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted-foreground">
          No data for this period yet. Search Console needs a few days of impressions before it reports anything.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[52%]">{pathOnly ? "Page" : "Search query"}</TableHead>
              <TableHead className="text-right">Clicks</TableHead>
              <TableHead className="text-right">Impr.</TableHead>
              <TableHead className="text-right">CTR</TableHead>
              <TableHead className="text-right">Pos.</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              let label = r.key;
              if (pathOnly) {
                try {
                  const u = new URL(r.key);
                  label = u.pathname + u.search;
                } catch {
                  label = r.key;
                }
              }
              return (
                <TableRow key={r.key}>
                  <TableCell className="font-medium text-foreground max-w-0 truncate" title={r.key}>
                    {label}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.clicks}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{r.impressions}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{pct(r.ctr)}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{pos(r.position)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </section>
  );
}