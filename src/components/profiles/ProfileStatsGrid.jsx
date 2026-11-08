import React from "react";
import { Award, BookOpen, Clock } from "lucide-react";

const EMPTY = "Not enough reading yet";

// Three plain facts about one profile. A tile with no records behind it says so
// rather than showing a zero that looks like a measurement.
export default function ProfileStatsGrid({ weekCount, minutes, valuesCovered, badgeCount }) {
  const tiles = [
    {
      icon: <BookOpen className="w-4 h-4" />,
      label: "Books read this week",
      value: weekCount > 0 ? String(weekCount) : EMPTY,
    },
    {
      icon: <Clock className="w-4 h-4" />,
      label: "Time spent reading",
      value: minutes > 0 ? `${minutes} min` : EMPTY,
    },
    {
      icon: <Award className="w-4 h-4" />,
      label: "Values covered",
      value: valuesCovered.length > 0 ? valuesCovered.join(", ") : EMPTY,
    },
  ];

  return (
    <div>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-xl border border-border bg-card p-4">
            <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              <span className="text-primary">{tile.icon}</span>
              {tile.label}
            </dt>
            <dd className="mt-1.5 text-sm font-bold text-foreground break-words">{tile.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">
        {badgeCount > 0
          ? `${badgeCount} badge${badgeCount === 1 ? "" : "s"} earned — only you can see them.`
          : "Badges stay private to this profile."}
      </p>
    </div>
  );
}