import React from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";

// In a store build no price and no outside checkout is shown. Where a price used
// to be, this stands in: the item is part of a membership, and a member simply
// signs in. It quotes no figure and offers no plan.
export default function StoreBuildPriceNote({ className = "", align = "start", compact = false }) {
  if (compact) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-sm font-bold text-foreground ${className}`}>
        <Lock className="w-3.5 h-3.5 text-primary" /> Included with your membership
      </span>
    );
  }

  return (
    <div className={`flex flex-col gap-1 ${align === "center" ? "items-center text-center" : ""} ${className}`}>
      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
        <Lock className="w-3.5 h-3.5 text-primary" /> Included with your membership
      </span>
      <Link to="/login" className="text-sm font-semibold text-primary hover:underline">
        Sign in
      </Link>
    </div>
  );
}