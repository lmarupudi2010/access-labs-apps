import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { localDay } from "@/lib/habitLoop";

// Daily reading minutes for one child over the last two weeks, drawn against
// the daily goal set on that child's own reader profile. A bar that reaches the
// line is a day the goal was met; the caption says how often that happened and
// what the child averages. Minutes come from the same ReadingActivity rows the
// reader ticks and the parent logs, so nothing here is estimated.
const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];
const DAYS = 14;

function buildSeries(activity, profileId, goal) {
  const byDay = new Map();
  for (const row of activity || []) {
    if ((row.profileId || null) !== (profileId || null)) continue;
    const day = String(row.day || "").slice(0, 10);
    if (!day) continue;
    byDay.set(day, (byDay.get(day) || 0) + (Number(row.minutes) || 0));
  }

  const series = [];
  const cursor = new Date();
  for (let i = DAYS - 1; i >= 0; i -= 1) {
    const date = new Date(cursor);
    date.setDate(date.getDate() - i);
    const minutes = Math.round(byDay.get(localDay(date)) || 0);
    series.push({
      day: localDay(date),
      label: WEEKDAY[date.getDay()],
      minutes,
      met: goal > 0 && minutes >= goal,
    });
  }
  return series;
}

export default function ReadingGoalChart({ activity, profile }) {
  const goal = Number(profile?.dailyGoalMinutes) > 0 ? Number(profile.dailyGoalMinutes) : 15;
  const series = buildSeries(activity, profile?.id, goal);
  const total = series.reduce((sum, day) => sum + day.minutes, 0);
  const metCount = series.filter((day) => day.met).length;
  const average = Math.round(total / DAYS);
  const top = Math.max(goal + 5, ...series.map((day) => day.minutes + 2));

  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Last 14 days
        </span>
        <span className="text-xs text-muted-foreground">
          {metCount} of {DAYS} days at goal · {average} min a day
        </span>
      </div>

      <div
        className="h-40 w-full"
        role="img"
        aria-label={`Daily reading minutes for ${profile?.nickname || "your child"} over the last ${DAYS} days, against a ${goal} minute daily goal`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={series}
            margin={{ top: 8, right: 8, bottom: 0, left: -22 }}
            barCategoryGap="18%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="label"
              interval={1}
              tick={{ fontSize: 10 }}
              stroke="hsl(var(--muted-foreground))"
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, top]}
              tick={{ fontSize: 10 }}
              stroke="hsl(var(--muted-foreground))"
              tickLine={false}
              width={34}
            />
            <Tooltip
              cursor={{ fill: "hsl(var(--muted))", opacity: 0.5 }}
              contentStyle={{
                borderRadius: 12,
                border: "1px solid hsl(var(--border))",
                background: "hsl(var(--card))",
                fontSize: 12,
              }}
              labelFormatter={(label, payload) => payload?.[0]?.payload?.day || label}
              formatter={(value) => [`${value} min`, "Read"]}
            />
            <ReferenceLine y={goal} stroke="hsl(var(--coral))" strokeDasharray="4 4" />
            <Bar dataKey="minutes" radius={[4, 4, 0, 0]}>
              {series.map((day) => (
                <Cell
                  key={day.day}
                  fill={day.met ? "hsl(var(--primary))" : "hsl(var(--accent))"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-primary" /> Goal met
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-accent" /> Under goal
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-4 border-t border-dashed border-coral" /> Daily goal {goal}m
        </span>
      </div>
    </div>
  );
}