import React from "react";
import { format } from "date-fns";
import { Calendar, Trash2, BookOpen } from "lucide-react";
import { buildGoogleCalendarUrl } from "@/lib/calendarLink";

export default function ScheduledSessionList({ sessions, onDelete }) {
  if (!sessions || sessions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
        <BookOpen className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-muted-foreground">No reading sessions scheduled yet.</p>
        <p className="text-sm text-muted-foreground/70 mt-1">Use the form to plan your first read-along.</p>
      </div>
    );
  }

  const sorted = [...sessions].sort(
    (a, b) => new Date(a.scheduledDateTime) - new Date(b.scheduledDateTime)
  );

  return (
    <div className="space-y-3">
      {sorted.map((s) => {
        const calUrl = buildGoogleCalendarUrl({
          title: `Read-along: ${s.bookTitle}`,
          startDateTime: s.scheduledDateTime,
          durationMin: s.durationMin,
          description: s.notes || `Reading session for ${s.bookTitle}`,
          recurrence: s.recurrence,
        });
        return (
          <div
            key={s.id}
            className="rounded-2xl bg-card border border-border p-5 soft-shadow flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <h3 className="font-bold text-foreground truncate">{s.bookTitle}</h3>
              <p className="text-sm text-muted-foreground mt-0.5">
                {format(new Date(s.scheduledDateTime), "EEE, MMM d 'at' h:mm a")}
                {" · "}
                {s.durationMin} min
                {s.recurrence !== "none" && (
                  <span className="ml-2 inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-accent/15 text-accent-foreground">
                    {s.recurrence === "daily" ? "Daily" : "Weekly"}
                  </span>
                )}
              </p>
              {s.notes && (
                <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{s.notes}</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={calUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 transition-colors"
              >
                <Calendar className="w-4 h-4" /> Add to Calendar
              </a>
              <button
                onClick={() => onDelete(s.id)}
                className="p-2 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                aria-label="Delete session"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}