import React from "react";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

// The heart on a book entry: filled when the book is on the reader's list, and
// one tap toggles it. Sized to a comfortable tap target.
export default function FavouriteHeart({ saved, busy = false, onToggle, title, className, size = "sm" }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      aria-pressed={saved}
      aria-label={
        saved ? `Remove ${title} from the reading list` : `Save ${title} to the reading list`
      }
      className={cn(
        "inline-flex items-center justify-center rounded-full border border-border bg-card/95 shadow-sm transition-colors hover:bg-secondary disabled:opacity-50",
        size === "md" ? "h-11 w-11" : "h-9 w-9",
        className
      )}
    >
      <Heart
        className={cn(
          size === "md" ? "h-5 w-5" : "h-4 w-4",
          saved ? "fill-coral text-coral" : "text-muted-foreground"
        )}
      />
    </button>
  );
}