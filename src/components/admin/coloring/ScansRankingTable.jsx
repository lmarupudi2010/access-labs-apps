import React from "react";

// Every book scanned in the last 30 days, best first, with its share of the
// window's scans. The chart shows the leaders at a glance; this lists them all.
export default function ScansRankingTable({ books = [], total = 0 }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-3 font-bold">#</th>
            <th className="py-2 pr-3 font-bold">Book</th>
            <th className="py-2 pr-3 font-bold">Catalogue</th>
            <th className="py-2 pr-3 text-right font-bold">Scans</th>
            <th className="py-2 text-right font-bold">Share</th>
          </tr>
        </thead>
        <tbody>
          {books.map((book, index) => (
            <tr key={book.id} className="border-b border-border/60 last:border-0">
              <td className="py-2 pr-3 text-muted-foreground">{index + 1}</td>
              <td className="py-2 pr-3 font-medium text-foreground">{book.title}</td>
              <td className="py-2 pr-3 text-muted-foreground">{book.catalogNumber || "—"}</td>
              <td className="py-2 pr-3 text-right font-semibold text-foreground">{book.count}</td>
              <td className="py-2 text-right text-muted-foreground">
                {total > 0 ? `${Math.round((book.count / total) * 100)}%` : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}