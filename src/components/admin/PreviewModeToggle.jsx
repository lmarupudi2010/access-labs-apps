import React from "react";
import { Eye } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { setPreviewCountry, usePreviewCountry } from "@/lib/previewMode";

// Admin-only "View as" control in the top bar: browse the site as a visitor in the US
// or in India. The choice lasts only for this browser session.
export default function PreviewModeToggle() {
  const { user } = useAuth();
  const preview = usePreviewCountry();
  if (user?.role !== "admin") return null;

  return (
    <label className="flex items-center gap-1.5 px-2 sm:px-2.5 h-10 rounded-xl bg-muted text-foreground shrink-0">
      <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="hidden lg:inline text-xs font-semibold whitespace-nowrap">View as</span>
      <select
        value={preview}
        onChange={(e) => setPreviewCountry(e.target.value)}
        aria-label="View the site as"
        className="bg-transparent text-xs sm:text-sm font-semibold outline-none cursor-pointer"
      >
        <option value="">Admin</option>
        <option value="US">Visitor (US)</option>
        <option value="IN">Visitor (India)</option>
      </select>
    </label>
  );
}

// The reminder strip shown under the top bar while a visitor preview is on.
export function PreviewBanner() {
  const { user } = useAuth();
  const preview = usePreviewCountry();
  if (user?.role !== "admin" || !preview) return null;

  return (
    <div className="bg-accent text-accent-foreground text-center text-xs font-bold px-4 py-2">
      Previewing as visitor &mdash; admin unlocks and Club status are hidden, prices in{" "}
      {preview === "IN" ? "rupees" : "US dollars"}.
    </div>
  );
}