import React from "react";
import { useAuth } from "@/lib/AuthContext";

// Admin-only marker for a fact the site does not hold yet. Visitors never see
// it — nothing is guessed on their side, and the owner is told what is missing.
export default function ToConfirm({ children }) {
  const { user } = useAuth();
  if (user?.role !== "admin") return null;
  return (
    <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-accent/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-foreground/70">
      TO CONFIRM · {children}
    </span>
  );
}