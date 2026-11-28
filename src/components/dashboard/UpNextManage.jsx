import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Pin, EyeOff, Eye, Undo2 } from "lucide-react";
import BookCover from "@/components/shared/BookCover";
import { fetchUpNext, updateUpNext } from "@/lib/upNext";

// The parent's view of one child's path: the same three picks the child sees,
// each one pinnable to the front or hideable from the path entirely.
export default function UpNextManage({ profile }) {
  const [path, setPath] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchUpNext(profile.id).then((result) => {
      if (!alive) return;
      setPath(result);
      setLoading(false);
    });
    return () => { alive = false; };
  }, [profile.id]);

  const apply = async (action, bookId) => {
    setBusy(bookId);
    const result = await updateUpNext(profile.id, action, bookId);
    if (result?.picks) setPath(result);
    setBusy(null);
  };

  const picks = path?.picks || [];
  const hiddenBooks = path?.hiddenBooks || [];

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h4 className="text-sm font-bold text-foreground">Up next for {profile.nickname}</h4>
      <p className="mt-1 text-xs text-muted-foreground">
        Pin a book to the front of the path, or hide one so it never appears there.
      </p>

      {loading ? (
        <p className="mt-3 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Computing this path…
        </p>
      ) : picks.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No books are available for this path yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {picks.map((pick) => (
            <li key={pick.id} className="flex items-center gap-3 rounded-lg border border-border p-2">
              <div className="w-9 shrink-0 aspect-[2/3] rounded overflow-hidden bg-muted border border-border">
                <BookCover src={pick.coverImageUrl} title={pick.title} alt={`Cover of ${pick.title}${pick.author ? ` by ${pick.author}` : ""}`} />
              </div>
              <div className="min-w-0 flex-1">
                <Link to={`/read-along/${pick.id}`} className="block text-sm font-semibold text-foreground truncate hover:text-primary">
                  {pick.title}
                </Link>
                <p className="text-xs text-muted-foreground truncate">
                  {pick.pinned ? "Pinned first" : pick.label || pick.ageRange || "In the path"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => apply("pin", pick.id)}
                disabled={busy === pick.id}
                aria-pressed={!!pick.pinned}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                  pick.pinned ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                <Pin className="w-3.5 h-3.5" /> {pick.pinned ? "Unpin" : "Pin"}
              </button>
              <button
                type="button"
                onClick={() => apply("hide", pick.id)}
                disabled={busy === pick.id}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                <EyeOff className="w-3.5 h-3.5" /> Hide
              </button>
            </li>
          ))}
        </ul>
      )}

      {hiddenBooks.length > 0 && (
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-xs font-semibold text-muted-foreground">Hidden from this path</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {hiddenBooks.map((book) => (
              <li key={book.id}>
                <button
                  type="button"
                  onClick={() => apply("show", book.id)}
                  disabled={busy === book.id}
                  className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  {book.title} <Undo2 className="w-3 h-3" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}