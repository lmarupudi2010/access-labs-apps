import React from "react";
import { Flame } from "lucide-react";

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

// The run of days read in a row, then the last seven days as dots so a child can
// see the chain forming. A day with any minutes fills; today is outlined.
export default function HabitStreakRow({ streak, week }) {
  const today = week[week.length - 1]?.day;

  return (
    <div className="min-w-0">
      <div className="flex items-baseline gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 text-lg font-extrabold text-foreground">
          <Flame
            className={`w-5 h-5 ${streak.current > 0 ? "text-coral" : "text-muted-foreground/50"}`}
          />
          {streak.current} day{streak.current === 1 ? "" : "s"} in a row
        </span>
        {streak.longest > streak.current && (
          <span className="text-xs font-bold text-muted-foreground">best {streak.longest}</span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {streak.current === 0
          ? "Read a little today to start a new streak."
          : "A day with any reading keeps the streak alive."}
      </p>

      <div className="mt-3 flex items-end gap-1.5">
        {week.map((day) => {
          const read = day.minutes > 0;
          const label = WEEKDAY[new Date(`${day.day}T00:00:00`).getDay()];
          const isToday = day.day === today;
          return (
            <div key={day.day} className="flex flex-col items-center gap-1">
              <span
                title={`${day.day}: ${day.minutes} min`}
                className={`h-7 w-7 rounded-full border flex items-center justify-center text-[11px] font-bold ${
                  read
                    ? "bg-primary border-primary text-primary-foreground"
                    : "bg-muted border-border text-muted-foreground"
                } ${isToday ? "ring-2 ring-accent ring-offset-1 ring-offset-card" : ""}`}
              >
                {read ? "✓" : ""}
              </span>
              <span className="text-[10px] font-bold uppercase text-muted-foreground">{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}