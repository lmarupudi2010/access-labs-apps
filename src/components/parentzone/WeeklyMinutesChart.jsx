import React from "react";

// Inline SVG bar chart of minutes per day for the last 7 days. No external
// chart library. `data` is an array of 7 { label, minutes } objects (oldest →
// newest). Empty days render as a zero-height bar so the chart never lies
// about activity (no-fake-claims policy).
export default function WeeklyMinutesChart({ data = [] }) {
  const days = data.length === 7 ? data : Array.from({ length: 7 }, (_, i) => ({ label: "", minutes: 0 }));
  const max = Math.max(1, ...days.map((d) => d.minutes || 0));
  const W = 320;
  const H = 140;
  const pad = { top: 10, right: 8, bottom: 26, left: 28 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const barGap = 8;
  const barW = (innerW - barGap * (days.length - 1)) / days.length;
  const total = days.reduce((s, d) => s + (d.minutes || 0), 0);

  // Y-axis gridlines (0, half, max) — rounded to nice numbers.
  const niceMax = Math.ceil(max / 5) * 5 || 5;
  const gridLines = [0, niceMax / 2, niceMax];

  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between mb-2">
        <span className="text-sm font-bold text-foreground">Weekly minutes</span>
        <span className="text-xs font-semibold text-muted-foreground">{Math.round(total)}m total</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Weekly reading minutes bar chart">
        {/* Gridlines + Y labels */}
        {gridLines.map((g) => {
          const y = pad.top + innerH - (g / niceMax) * innerH;
          return (
            <g key={g}>
              <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke="hsl(var(--border))" strokeWidth={1} strokeDasharray={g === 0 ? "0" : "3 3"} />
              <text x={pad.left - 6} y={y + 3} textAnchor="end" className="fill-muted-foreground" style={{ fontSize: 9 }}>
                {g}m
              </text>
            </g>
          );
        })}
        {/* Bars */}
        {days.map((d, i) => {
          const h = niceMax > 0 ? ((d.minutes || 0) / niceMax) * innerH : 0;
          const x = pad.left + i * (barW + barGap);
          const y = pad.top + innerH - h;
          const isToday = i === days.length - 1;
          return (
            <g key={i}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(0, h)}
                rx={3}
                fill={isToday ? "hsl(var(--accent))" : "hsl(var(--primary))"}
                opacity={d.minutes > 0 ? 1 : 0.25}
              />
              {d.minutes > 0 && (
                <text x={x + barW / 2} y={y - 3} textAnchor="middle" className="fill-foreground" style={{ fontSize: 9, fontWeight: 700 }}>
                  {d.minutes}
                </text>
              )}
              <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 9 }}>
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}