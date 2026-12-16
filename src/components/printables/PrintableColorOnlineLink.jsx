import React from "react";
import { Link } from "react-router-dom";
import { Palette } from "lucide-react";
import { printableColoringPath, supportsOnScreenColoring } from "@/lib/printableColoring";

// Finger-color this printable on phone, tablet or desktop (shared ColoringCanvas).
export default function PrintableColorOnlineLink({ printable, className = "" }) {
  if (!supportsOnScreenColoring(printable)) return null;
  const to = printableColoringPath(printable.slug || printable.id, 1);
  if (!to) return null;
  return (
    <Link
      to={to}
      className={
        className ||
        "inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-primary/30 text-primary font-semibold hover:bg-primary/10 transition-colors"
      }
    >
      <Palette className="w-4 h-4" aria-hidden="true" /> Color on screen
    </Link>
  );
}