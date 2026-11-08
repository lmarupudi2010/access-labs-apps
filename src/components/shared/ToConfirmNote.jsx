import React from "react";
import { useAuth } from "@/lib/AuthContext";

// An admin-only placeholder for anything this project cannot verify yet. It
// renders only for an admin, so no unconfirmed wording is ever shown to a
// visitor as if it were settled.
export default function ToConfirmNote({ children, className = "" }) {
  const { user } = useAuth();
  if (user?.role !== "admin") return null;
  return (
    <p
      className={`mt-4 inline-flex rounded-xl border border-dashed border-amber-500 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 ${className}`}
    >
      {children}
    </p>
  );
}