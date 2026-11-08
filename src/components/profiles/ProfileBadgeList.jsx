import React from "react";
import { Award } from "lucide-react";

// A profile's badges. Rendered here and nowhere else: no public page, no share
// link, no social button.
export default function ProfileBadgeList({ badges }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h4 className="text-sm font-bold text-foreground">Badges</h4>
      {badges.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">Not enough reading yet</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {badges.map((badge) => (
            <li
              key={badge.id || `${badge.badgeKey}-${badge.value || ""}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1.5 text-xs font-bold text-accent-foreground"
            >
              <Award className="w-3.5 h-3.5" />
              {badge.label}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Private to this profile.</p>
    </div>
  );
}