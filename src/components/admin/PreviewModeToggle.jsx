import React from "react";
import { Check, Eye } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/AuthContext";
import { setPreviewCountry, usePreviewCountry } from "@/lib/previewMode";

const OPTIONS = [
  { value: "", label: "Admin" },
  { value: "US", label: "Visitor (US)" },
  { value: "IN", label: "Visitor (India)" },
];

// Admin-only "View as" control: browse the site as a visitor in the US or in India.
// The choice lasts only for this browser session. On phones it collapses to a single
// icon button so the top bar still fits the screen.
export default function PreviewModeToggle() {
  const { user } = useAuth();
  const preview = usePreviewCountry();
  if (user?.role !== "admin") return null;

  return (
    <>
      <label className="hidden sm:flex items-center gap-1.5 px-2.5 h-10 rounded-xl bg-muted text-foreground shrink-0">
        <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden lg:inline text-xs font-semibold whitespace-nowrap">View as</span>
        <select
          value={preview}
          onChange={(e) => setPreviewCountry(e.target.value)}
          aria-label="View the site as"
          className="bg-transparent text-xs sm:text-sm font-semibold outline-none cursor-pointer"
        >
          {OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="View the site as"
            className="sm:hidden w-10 h-10 rounded-xl bg-muted text-foreground flex items-center justify-center shrink-0"
          >
            <Eye className="w-4 h-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {OPTIONS.map((option) => (
            <DropdownMenuItem
              key={option.value}
              onSelect={() => setPreviewCountry(option.value)}
              className="gap-2"
            >
              <Check
                className={`w-4 h-4 ${preview === option.value ? "opacity-100" : "opacity-0"}`}
              />
              {option.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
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