import React from "react";
import { Link } from "react-router-dom";
import { ClipboardList } from "lucide-react";
import PendingRosterList from "@/components/teachers/PendingRosterList";

// The class code, how students join, and the roster — nickname only, because a
// ClassroomStudent has no field for anything else. Children staged from Google
// Classroom wait below the roster until the teacher confirms them.
export default function RosterCard({ classroom, students, pending, onChanged }) {
  if (!classroom) return null;
  const count = students.length;
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
        <ClipboardList className="w-4 h-4 text-primary" /> {classroom.className}
      </h2>

      <div className="mt-3 rounded-xl bg-secondary/60 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Class code</p>
        <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.25em] text-foreground">
          {classroom.classCode}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Students open <Link to="/join-class" className="font-bold text-primary hover:underline">Join a class</Link>{" "}
          and type this code with a nickname. No email or full name is asked for.
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">Students</h3>
        <span className="text-xs font-semibold text-muted-foreground">{count}/35</span>
      </div>

      {count === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          No one has joined yet. Share the code above.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {students.map((student) => (
            <li key={student.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="font-semibold text-foreground">{student.nickname}</span>
              <span className="text-xs text-muted-foreground">
                {student.lastActiveAt
                  ? `Last active ${new Date(student.lastActiveAt).toLocaleDateString()}`
                  : "No activity yet"}
              </span>
            </li>
          ))}
        </ul>
      )}

      <PendingRosterList classroomId={classroom.id} pending={pending} onChanged={onChanged} />
    </section>
  );
}