import React from "react";
import { Download } from "lucide-react";
import ClassReadingChecks from "@/components/teachers/ClassReadingChecks";
import { exportClassReadingCheckPdf } from "@/lib/classReadingCheckPdf";

// Per assignment, per student: finished, in progress or not started, taken
// straight from ReadingProgress and FinishedBook records linked to the
// ClassroomStudent. With no record the answer is always "Not started".
const STATUS = {
  finished: { label: "Finished", className: "bg-emerald-100 text-emerald-900" },
  "in-progress": { label: "In progress", className: "bg-amber-100 text-amber-900" },
  "not-started": { label: "Not started", className: "bg-muted text-muted-foreground" },
};

export default function ProgressGrid({
  students,
  assignments,
  statuses,
  classroomId,
  className,
  checks,
  onCheckSaved,
}) {
  const rows = students || [];
  const books = assignments || [];

  // One PDF for this class: every student on the grid, with their latest
  // reading check. The rows handed to the PDF are exactly this class's roster.
  const exportPdf = () => {
    exportClassReadingCheckPdf({
      className,
      rows: rows.map((student) => {
        const check = checks?.[student.id] || null;
        return {
          nickname: student.nickname,
          checkedOn: check?.checkedOn || null,
          accuracyPct: check?.accuracyPct ?? 0,
          wordsPerMinute: check?.wordsPerMinute ?? 0,
          comprehensionPct: check?.comprehensionPct ?? 0,
        };
      }),
    });
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold text-foreground">Class progress</h2>
        {rows.length > 0 && (
          <button
            type="button"
            onClick={exportPdf}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <Download className="h-4 w-4" /> Reading Check PDF
          </button>
        )}
      </div>

      {books.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          Assign a book to see progress for the class.
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          No students have joined yet.
        </p>
      ) : (
        <>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-card px-2 py-2 text-left text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Student
                  </th>
                  {books.map((assignment) => (
                    <th
                      key={assignment.id}
                      className="px-2 py-2 text-left text-xs font-bold text-foreground align-bottom"
                    >
                      <span className="block max-w-[140px] truncate">{assignment.book?.title || "Book"}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((student) => (
                  <tr key={student.id} className="border-t border-border">
                    <th scope="row" className="sticky left-0 bg-card px-2 py-2 text-left font-semibold text-foreground">
                      {student.nickname}
                    </th>
                    {books.map((assignment) => {
                      const value = statuses?.[assignment.id]?.[student.id] || "not-started";
                      const meta = STATUS[value] || STATUS["not-started"];
                      return (
                        <td key={assignment.id} className="px-2 py-2">
                          <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${meta.className}`}>
                            {meta.label}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Taken from each student's own reading records. A book with no record shows as not started.
          </p>
        </>
      )}

      {rows.length > 0 && (
        <ClassReadingChecks
          classroomId={classroomId}
          students={rows}
          checks={checks}
          onSaved={onCheckSaved}
        />
      )}
    </section>
  );
}