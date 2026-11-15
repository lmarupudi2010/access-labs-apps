import React from "react";

// Today's reading as a ring: minutes read against the child's own daily goal.
// Filled with the warm accent while in progress, and with teal once it is met.
export default function HabitGoalRing({ minutes, goal, pct, met }) {
  const size = 112;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const done = Math.min(100, Math.max(0, pct));

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        className="-rotate-90"
        role="img"
        aria-label={`${Math.round(minutes)} of ${goal} minutes read today`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className={met ? "stroke-primary" : "stroke-accent"}
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (circumference * done) / 100}
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold leading-none text-foreground">
          {Math.round(minutes)}
        </span>
        <span className="mt-1 text-xs font-bold text-muted-foreground">of {goal} min</span>
      </div>
    </div>
  );
}