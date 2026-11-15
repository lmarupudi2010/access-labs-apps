import React from "react";
import { Info } from "lucide-react";

// Said plainly wherever the family apps are listed: the reading membership is
// about books and printables, and an app is bought on its own.
export default function AppMembershipNote({ className = "" }) {
  return (
    <p className={`flex items-start gap-2 text-sm text-muted-foreground ${className}`}>
      <Info className="mt-0.5 w-4 h-4 shrink-0 text-primary" />
      <span>
        The reading membership does not include the family apps. Each app is a separate
        subscription, priced on its own.
      </span>
    </p>
  );
}