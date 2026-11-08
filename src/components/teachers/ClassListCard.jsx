import React from "react";
import { Archive, CheckCircle2 } from "lucide-react";

// The teacher's classes. Selecting one drives the roster, assignments and
// progress beside it; archiving keeps every record and only stops new joins.
export default function ClassListCard({ classrooms, activeId, onSelect, onArchive }) {
  if (classrooms.length === 0) return null;
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground">Your classes</h2>
      <ul className="mt-3 space-y-2">
        {classrooms.map((room) => {
          const active = room.id === activeId;
          return (
            <li
              key={room.id}
              className={`rounded-xl border p-3 transition-colors ${
                active ? "border-primary bg-secondary/50" : "border-border"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" onClick={() => onSelect(room.id)} className="text-left">
                  <span className="block text-sm font-bold text-foreground">{room.className}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Code {room.classCode} · {room.studentCount}/35 students · {room.assignmentCount} books
                  </span>
                </button>
                <div className="flex items-center gap-2">
                  {room.isActive === false ? (
                    <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
                      Archived
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onArchive(room.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-bold text-foreground/70 hover:bg-muted"
                    >
                      <Archive className="w-3.5 h-3.5" /> Archive
                    </button>
                  )}
                  {active && <CheckCircle2 className="w-4 h-4 text-primary" />}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}