import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Check, Loader2, UserMinus } from "lucide-react";

// Children brought in from Google Classroom wait here. They are not in the
// class — they have no progress, no assignments and no reading records — until
// the teacher confirms them, one at a time or all at once.
export default function PendingRosterList({ classroomId, pending, onChanged }) {
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  if (!pending || pending.length === 0) return null;

  const act = async (action, studentIds, marker) => {
    setBusyId(marker);
    setError("");
    try {
      await base44.functions.invoke("classroomGoogleImport", {
        action,
        classroomId,
        studentIds,
      });
      await onChanged?.();
    } catch (err) {
      setError(err?.response?.data?.error || "That did not go through. Please try again.");
    } finally {
      setBusyId("");
    }
  };

  const allIds = pending.map((row) => row.id);

  return (
    <div className="mt-4 rounded-xl border border-accent/40 bg-accent/10 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-foreground">
          Waiting for your confirmation ({pending.length})
        </h3>
        <button
          type="button"
          onClick={() => act("confirm", allIds, "all")}
          disabled={Boolean(busyId)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-60"
        >
          {busyId === "all" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          Confirm all
        </button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        These children came from Google Classroom. They are not in the class until you confirm them.
      </p>

      <ul className="mt-2 divide-y divide-border">
        {pending.map((student) => (
          <li key={student.id} className="flex items-center justify-between gap-2 py-2">
            <span className="text-sm font-semibold text-foreground">{student.nickname}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => act("confirm", [student.id], student.id)}
                disabled={Boolean(busyId)}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted disabled:opacity-60"
              >
                {busyId === student.id ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
                Confirm
              </button>
              <button
                type="button"
                onClick={() => act("dismiss", [student.id], `x-${student.id}`)}
                disabled={Boolean(busyId)}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground/70 hover:bg-muted disabled:opacity-60"
              >
                {busyId === `x-${student.id}` ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <UserMinus className="h-3 w-3" />
                )}
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>

      {error && <p className="mt-2 text-xs font-semibold text-destructive">{error}</p>}
    </div>
  );
}