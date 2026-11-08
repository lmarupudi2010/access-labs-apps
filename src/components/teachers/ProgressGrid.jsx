import React from "react";

// Per assignment, per student: finished, in progress or not started, taken
// straight from ReadingProgress and FinishedBook records linked to the
// ClassroomStudent. With no record the answer is always "Not started".
const STATUS = {
  finished: { label: "Finished", className: "bg-emerald-100 text-emerald-900" },
  "in-progress": { label: "In progress", className: "bg-amber-100 text-amber-900" },
  "not-started": { label: "Not started", className: "bg-muted text-muted-foreground" },
};

export default function ProgressGrid({ students, assignments, statuses }) {
  if (assignments.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-heading text-lg font-bold text-foreground">Class progress</h2>
        <p className="mt-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          Assign a book to see progress for the class.
        </p>
      </section>
    );
  }

  if (students.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-heading text-lg font-bold text-foreground">Class progress</h2>
        <p className="mt-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          No students have joined yet.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground">Class progress</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 bg-card px-2 py-2 text-left text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Student
              </th>
              {assignments.map((assignment) => (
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
            {students.map((student) => (
              <tr key={student.id} className="border-t border-border">
                <th scope="row" className="sticky left-0 bg-card px-2 py-2 text-left font-semibold text-foreground">
                  {student.nickname}
                </th>
                {assignments.map((assignment) => {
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
    </section>
  );
}