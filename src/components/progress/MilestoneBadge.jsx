import React from "react";
import { Award, Sparkles, BookOpen, Library, Compass, Crown, Lock } from "lucide-react";

const ICONS = { Sparkles, BookOpen, Library, Compass, Crown };

// A milestone achievement badge. Earned badges glow; locked ones show the
// threshold still needed.
export default function MilestoneBadge({ milestone, earned, earnedAt }) {
  const Icon = ICONS[milestone.iconKey] || Award;
  return (
    <div
      className={`rounded-2xl border p-4 text-center transition ${
        earned ? "border-accent/50 bg-accent/10 soft-shadow" : "border-border bg-muted/40"
      }`}
    >
      <div
        className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-2 border-2 ${
          earned
            ? "bg-accent text-accent-foreground border-accent-foreground/20"
            : "bg-muted text-muted-foreground border-border"
        }`}
      >
        {earned ? <Icon className="w-7 h-7" /> : <Lock className="w-5 h-5" />}
      </div>
      <h3 className="font-bold text-sm text-foreground">{milestone.name}</h3>
      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{milestone.description}</p>
      {earned && earnedAt ? (
        <p className="text-[11px] text-accent-foreground font-semibold mt-1.5">
          Earned {new Date(earnedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
        </p>
      ) : (
        <p className="text-[11px] text-muted-foreground mt-1.5">
          Finish {milestone.threshold} {milestone.threshold === 1 ? "story" : "stories"}
        </p>
      )}
    </div>
  );
}