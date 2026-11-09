import React from "react";
import { BookOpenCheck } from "lucide-react";

// Which standards the class's completed books covered this term. Every row comes
// from an approved book-standard link on a book a student in this class really
// finished inside the term window.
export default function ClassStandardsCard({ report }) {
  if (!report) return null;
  const coverage = report.coverage || [];

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="inline-flex items-center gap-2 font-extrabold text-foreground">
        <BookOpenCheck className="w-5 h-5 text-primary" /> Standards covered
      </h2>
      <p className="text-sm text-muted-foreground">
        From books this class finished since {report.termStart || "—"}.
      </p>

      {coverage.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No approved standards yet — they appear once a student finishes a book that has been
          tagged on Admin → Standards.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-3">Standard</th>
                <th className="py-2 px-3">Covered by</th>
                <th className="py-2 pl-3">Students</th>
              </tr>
            </thead>
            <tbody>
              {coverage.map((row) => (
                <tr key={row.code} className="border-t border-border align-top">
                  <td className="py-2 pr-3">
                    <span className="font-bold text-foreground">{row.code}</span>
                    <span className="ml-1.5 text-xs text-muted-foreground">{row.grade}</span>
                    <p className="mt-1 max-w-md text-xs text-muted-foreground">{row.description}</p>
                  </td>
                  <td className="py-2 px-3 text-foreground/80">{row.books.join(", ") || "—"}</td>
                  <td className="py-2 pl-3">{row.students}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}