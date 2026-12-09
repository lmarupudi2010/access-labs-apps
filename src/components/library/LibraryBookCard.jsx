import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, CheckCircle2, Crown } from "lucide-react";
import { Image } from "@/components/ui/image";
import BookCover from "@/components/shared/BookCover";
import ColoringBookActions from "@/components/books/ColoringBookActions";
import { isColoringBook } from "@/lib/coloringBooks";
import ReadingLevelBadge from "@/components/books/ReadingLevelBadge";
import OfflineBookButton from "@/components/pwa/OfflineBookButton";
import FavouriteHeart from "@/components/books/FavouriteHeart";
import { authorCreditName } from "@/lib/authors";

// A compact card for the Library page. Shows cover, title, progress bar,
// completed badge, and a single primary action supplied by the page.
export default function LibraryBookCard({
  book,
  progressPct = null,
  completed = false,
  actionLabel,
  actionTo,
  onAction,
  actionIcon: ActionIcon = BookOpen,
  actionVariant = "primary",
  badge,
  unavailable = false,
  canSaveOffline = false,
  favourite = null,
}) {
  const to = actionTo || `/read-along/${book.id}`;
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden soft-shadow flex flex-col">
      <div className="relative">
        <Link to={`/books/${book.slug || book.id}`} className="block aspect-[2/3] bg-muted overflow-hidden">
          <BookCover record={book} title={book.title} alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`} />
        </Link>
        {favourite && (
          <FavouriteHeart
            saved={favourite.saved}
            busy={favourite.busy}
            onToggle={favourite.onToggle}
            title={book.title}
            className="absolute right-2 top-2 z-10"
          />
        )}
      </div>
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-foreground leading-tight line-clamp-2">{book.title}</h3>
          {badge}
        </div>
        {authorCreditName(book.author) && <p className="text-xs text-muted-foreground mt-1">{authorCreditName(book.author)}</p>}
        <div className="mt-2">
          <ReadingLevelBadge book={book} />
        </div>

        {progressPct != null && !completed && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span>Progress</span>
              <span className="font-semibold">{progressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-accent rounded-full" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}
        {completed && (
          <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <CheckCircle2 className="w-4 h-4" /> Completed
          </span>
        )}
        {unavailable && (
          <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Crown className="w-4 h-4" /> Subscription lapsed
          </span>
        )}

        <div className="mt-4 pt-3 border-t border-border mt-auto">
          {isColoringBook(book) ? (
            <ColoringBookActions book={book} compact />
          ) : onAction ? (
            <button
              type="button"
              onClick={onAction}
              className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-semibold text-sm transition-colors ${
                actionVariant === "primary"
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-muted text-foreground hover:bg-muted/70"
              }`}
            >
              <ActionIcon className="w-4 h-4" /> {actionLabel}
            </button>
          ) : (
            <Link
              to={to}
              className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-semibold text-sm transition-colors ${
                actionVariant === "primary"
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-muted text-foreground hover:bg-muted/70"
              }`}
            >
              <ActionIcon className="w-4 h-4" /> {actionLabel}
            </Link>
          )}
        </div>

        {canSaveOffline && !isColoringBook(book) && (
          <OfflineBookButton book={book} entitled compact />
        )}
      </div>
    </div>
  );
}