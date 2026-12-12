import React from "react";
import { Link } from "react-router-dom";
import { Crown } from "lucide-react";

// The site's subscribe button. Every plan — and every payment link — lives on the
// membership page, so this sends the visitor there to choose one.
export default function MembershipPlansButton({
  label = "See membership plans",
  className,
}) {
  return (
    <Link
      to="/membership"
      className={
        className ||
        "inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-foreground/90 text-background font-semibold hover:bg-foreground transition-colors"
      }
    >
      <Crown className="w-5 h-5" /> {label}
    </Link>
  );
}