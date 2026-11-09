import React from "react";
import { Download, Loader2 } from "lucide-react";
import { downloadCsv, toCsv } from "@/lib/csv";

function levelText(level) {
  return Number(level) > 0 ? `Level ${level}` : "—";
}

// The class report: per student and per assignment, built only from this
// class's own records. The CSV is made from exactly the rows on screen, so it
// can never carry another classroom's data.
export default function ClassReportCard({ report, className, loading }) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Building the class report…
        </div>
      </div>
    );
  }
  if (!report) return null;

  const students = report.students || [];
  const assignments = report.assignments || [];

  const exportStudents = () => {
    const csv = toCsv(students, [
      { key: "nickname", label: "Student (nickname)" },
      { key: "booksFinished", label: "Books finished" },
      { key: "minutesRead", label: "Minutes read" },
      { key: "quizPct", label: "Quiz % correct", value: (r) => (r.quizPct === null ? "" : `${r.quizPct}%`) },
      { key: "readingLevel", label: "Reading level", value: (r) => (r.readingLevel ? `Level ${r.readingLevel}` : "") },
    ]);
    downloadCsv(`${className || "class"}-report.csv`.replace(/\s+/g, "-").toLowerCase(), csv);
  };

  const exportAssignments = () => {
    const csv = toCsv(assignments, [
      { key: "title", label: "Book" },
      { key: "dueDate", label: "Due" },
      { key: "finished", label: "Finished" },
      { key: "inProgress", label: "In progress" },
      { key: "notStarted", label: "Not started" },
    ]);
    downloadCsv(`${className || "class"}-assignments.csv`.replace(/\s+/g, "-").toLowerCase(), csv);
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-extrabold text-foreground">Class report</h2>
          <p className="text-sm text-muted-foreground">
            {className ? `${className} · ` : ""}real reading records only. Term window starts{" "}
            {report.termStart || "—"}.
          </p>
        </div>
        <button
          type="button"
          onClick={exportStudents}
          disabled={students.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pr-3">Student</th>
              <th className="py-2 px-3">Books finished</th>
              <th className="py-2 px-3">Minutes read</th>
              <th className="py-2 px-3">Quiz % correct</th>
              <th className="py-2 pl-3">Reading level</th>
            </tr>
          </thead>
          <tbody>
            {students.length === 0 && (
              <tr>
                <td colSpan={5} className="py-4 text-muted-foreground">
                  No students have joined this class yet.
                </td>
              </tr>
            )}
            {students.map((student) => (
              <tr key={student.id} className="border-t border-border">
                <td className="py-2 pr-3 font-semibold text-foreground">{student.nickname}</td>
                <td className="py-2 px-3">{student.booksFinished}</td>
                <td className="py-2 px-3">{student.minutesRead}</td>
                <td className="py-2 px-3">{student.quizPct === null ? "—" : `${student.quizPct}%`}</td>
                <td className="py-2 pl-3">{levelText(student.readingLevel)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted-foreground">
          By assignment
        </h3>
        <button
          type="button"
          onClick={exportAssignments}
          disabled={assignments.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50"
        >
          <Download className="w-4 h-4" /> Assignment CSV
        </button>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pr-3">Book</th>
              <th className="py-2 px-3">Due</th>
              <th className="py-2 px-3">Finished</th>
              <th className="py-2 px-3">In progress</th>
              <th className="py-2 pl-3">Not started</th>
            </tr>
          </thead>
          <tbody>
            {assignments.length === 0 && (
              <tr>
                <td colSpan={5} className="py-4 text-muted-foreground">
                  No books are set for this class yet.
                </td>
              </tr>
            )}
            {assignments.map((assignment) => (
              <tr key={assignment.id} className="border-t border-border">
                <td className="py-2 pr-3 font-semibold text-foreground">{assignment.title}</td>
                <td className="py-2 px-3">{assignment.dueDate || "—"}</td>
                <td className="py-2 px-3">{assignment.finished}</td>
                <td className="py-2 px-3">{assignment.inProgress}</td>
                <td className="py-2 pl-3">{assignment.notStarted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}