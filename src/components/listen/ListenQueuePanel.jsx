import React from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ListMusic, Play, X } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { queueStartPath } from "@/lib/listenQueue";

// The play-next queue: the books lined up to play one after another. Listen mode
// hands straight on to the next one when a book finishes.
export default function ListenQueuePanel({ items, onMove, onRemove, onClear }) {
  return (
    <section
      aria-labelledby="listen-queue-heading"
      className="rounded-2xl border border-border bg-card p-5 soft-shadow"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2
            id="listen-queue-heading"
            className="inline-flex items-center gap-2 font-display text-xl font-extrabold text-foreground"
          >
            <ListMusic className="h-5 w-5 text-primary" /> Play next
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length
              ? `${items.length} ${items.length === 1 ? "book" : "books"} lined up. When one finishes, the next starts.`
              : "Add a book with Play next and it will follow the one playing."}
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="shrink-0 text-xs font-semibold text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Clear
          </button>
        )}
      </div>

      {items.length > 0 && (
        <>
          <Link
            to={queueStartPath(items)}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-accent-foreground transition-colors hover:bg-accent/90"
          >
            <Play className="h-4 w-4" /> Play the queue
          </Link>
          <ol className="mt-4 space-y-2">
            {items.map((item, index) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-background p-2"
              >
                <span className="w-5 shrink-0 text-center text-xs font-bold text-muted-foreground">
                  {index + 1}
                </span>
                <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-muted">
                  <BookCover record={item} title={item.title} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {[item.ageRange, item.pageCount ? `${item.pageCount} pages` : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMove(item.id, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${item.title} earlier`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMove(item.id, 1)}
                    disabled={index === items.length - 1}
                    aria-label={`Move ${item.title} later`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    aria-label={`Remove ${item.title} from the queue`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}