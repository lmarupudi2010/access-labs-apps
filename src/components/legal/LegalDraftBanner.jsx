import React from "react";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { usePreviewCountry } from "@/lib/previewMode";

// The legal pages are still drafts. This reminder is for the owner only: it is
// hidden from visitors, and stays hidden while an admin is previewing the site
// as a visitor.
export default function LegalDraftBanner() {
  const { user } = useAuth();
  const previewCountry = usePreviewCountry();

  if (user?.role !== "admin" || previewCountry) return null;

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 mb-6">
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-accent" />
      <p className="text-sm font-semibold text-foreground">
        Draft — have this reviewed by a lawyer before launch.
      </p>
    </div>
  );
}