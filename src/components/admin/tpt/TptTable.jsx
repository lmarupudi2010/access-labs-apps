import React from "react";

function Yes({ ok }) {
  return ok ? <span className="text-primary font-semibold">Yes</span> : <span className="text-coral font-semibold">No</span>;
}

// Every printable with its derived listing columns, file status and flags.
export default function TptTable({ records }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-[900px] text-sm">
        <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="p-3">Printable</th>
            <th className="p-3">Grades</th>
            <th className="p-3">Subject</th>
            <th className="p-3">Type</th>
            <th className="p-3">Price</th>
            <th className="p-3">Preview PDF</th>
            <th className="p-3">Thumbnail</th>
            <th className="p-3">Flags</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id} className="border-t border-border align-top">
              <td className="p-3">
                <div className="font-semibold text-foreground">{record.title}</div>
                <div className="text-xs text-muted-foreground">{record.category}</div>
              </td>
              <td className="p-3 whitespace-nowrap">{record.grade_levels || "TO CONFIRM"}</td>
              <td className="p-3">{record.subject || "TO CONFIRM"}</td>
              <td className="p-3">{record.resource_type || "TO CONFIRM"}</td>
              <td className="p-3 whitespace-nowrap">
                {record.price_usd === null || record.price_usd === undefined || record.price_usd === ""
                  ? "TO CONFIRM"
                  : `$${record.price_usd}`}
              </td>
              <td className="p-3">
                <Yes ok={!!record.preview_pdf_url} />
              </td>
              <td className="p-3">
                <Yes ok={!!record.thumbnail_square_url} />
              </td>
              <td className="p-3">
                {(record.tpt_flags || []).length ? (
                  <div className="flex flex-wrap gap-1">
                    {record.tpt_flags.map((flag) => (
                      <span
                        key={flag}
                        className="rounded-full bg-coral/10 px-2 py-0.5 text-[11px] font-semibold text-coral"
                      >
                        {flag.replace("TO CONFIRM: ", "")}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">None</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}