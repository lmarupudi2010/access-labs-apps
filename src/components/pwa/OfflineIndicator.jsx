import React from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

// A slim, child-friendly banner shown only when the browser is offline.
// Rendered globally so it appears on every page without touching page layouts.
export default function OfflineIndicator() {
  const { offline } = useOnlineStatus();
  if (!offline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-[60] w-full bg-accent text-accent-foreground text-sm font-semibold text-center py-1.5 px-3"
    >
      <span className="inline-flex items-center gap-1.5">
        <WifiOff className="w-3.5 h-3.5" />
        You&rsquo;re offline — downloaded books and cached pages still work.
      </span>
    </div>
  );
}