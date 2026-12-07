import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { GAP_FIELDS } from "@/lib/catalogHealth";

const PAGE_SIZE = 100;

// The books that miss at least one gap, each with the gaps it is missing. Read
// only: nothing here edits a record.
export default function GapBookTable({ rows }) {
  const [shown, setShown] = useState(PAGE_SIZE);

  if (rows.length === 0) {
    return (
      <p className="mt-4 rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
        No published book in this view is missing any of these fields.
      </p>
    );
  }

  const visible = rows.slice(0, shown);

  return (
    <div className="mt-4">
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Book</th>
              <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Type</th>
              <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Missing</th>
              <th className="px-4 py-2.5 font-semibold">Fields</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((row) => (
              <tr key={row.id} className="align-top">
                <td className="px-4 py-2.5">
                  <p className="font-semibold text-foreground">{row.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {[row.catalogNumber, row.slug].filter(Boolean).join(" · ") || "no catalogue number"}
                  </p>
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">
                  {row.bookType || "—"}
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap font-semibold text-foreground">
                  {row.missing}
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {GAP_FIELDS.filter((field) => row.flags[field.key]).map((field) => (
                      <span
                        key={field.key}
                        className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground/70"
                      >
                        {field.label}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown < rows.length && (
        <Button variant="outline" className="mt-3" onClick={() => setShown((n) => n + PAGE_SIZE)}>
          Show more ({rows.length - shown} left)
        </Button>
      )}
    </div>
  );
}