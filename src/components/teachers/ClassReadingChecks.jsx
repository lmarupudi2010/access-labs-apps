import React, { useState } from "react";
import { ClipboardCheck } from "lucide-react";
import ReadingCheckDialog from "@/components/teachers/ReadingCheckDialog";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayText(iso) {
  const [year, month, day] = String(iso || "").split("-");
  if (!year || !month || !day) return "—";
  return `${Number(day)} ${MONTHS[Number(month) - 1] || ""} ${year}`.trim();
}

// The class's reading checks: one row per student with the scores from their
// most recent check. A student not checked yet reads "Not checked" and can be
// added here; saving a check reloads the class report so the PDF is current.
export default function ClassReadingChecks({ classroomId, students, checks, onSaved }) {
  const [openStudent, setOpenStudent] = useState(null);
  const rows = Array.isArray(students) ? students : [];

  return (
    <div className="mt-6 border-t border-border pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-muted-foreground">
            <ClipboardCheck className="h-4 w-4" /> Reading checks
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Accuracy, words per minute and comprehension for each student in this class.
          </p>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pr-3">Student</th>
              <th className="py-2 px-3">Accuracy</th>
              <th className="py-2 px-3">Words per minute</th>
              <th className="py-2 px-3">Comprehension</th>
              <th className="py-2 px-3">Checked</th>
              <th className="py-2 pl-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map((student) => {
              const check = checks?.[student.id] || null;
              return (
                <tr key={student.id} className="border-t border-border">
                  <td className="py-2 pr-3 font-semibold text-foreground">{student.nickname}</td>
                  <td className="py-2 px-3">{check ? `${check.accuracyPct}%` : "—"}</td>
                  <td className="py-2 px-3">{check ? check.wordsPerMinute : "—"}</td>
                  <td className="py-2 px-3">{check ? `${check.comprehensionPct}%` : "—"}</td>
                  <td className="py-2 px-3 text-muted-foreground">
                    {check ? dayText(check.checkedOn) : "Not checked"}
                  </td>
                  <td className="py-2 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => setOpenStudent(student)}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
                    >
                      {check ? "Update" : "Add check"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ReadingCheckDialog
        open={Boolean(openStudent)}
        onOpenChange={(next) => !next && setOpenStudent(null)}
        classroomId={classroomId}
        student={openStudent}
        check={openStudent ? checks?.[openStudent.id] || null : null}
        onSaved={() => {
          setOpenStudent(null);
          onSaved?.();
        }}
      />
    </div>
  );
}