import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { BookOpen, Loader2 } from "lucide-react";
import BookPageManager from "@/components/admin/BookPageManager";

// Admin page: pick a book, then manage its BookPage rows. Admin-only route
// (gated by ProtectedRoute + role in App.jsx).
export default function AdminBookPages() {
  const [books, setBooks] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await base44.entities.Book.filter({}, "title", 100);
        if (!cancelled) {
          setBooks(list);
          if (list[0]) setSelectedId(list[0].id);
        }
      } catch {
        if (!cancelled) setBooks([]);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const filtered = (books || []).filter((b) =>
    !query.trim() || (b.title || "").toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="p-8">
      <h1 className="text-2xl font-extrabold text-foreground mb-1">Book Pages</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Manage the page-by-page read-along content for each book.
      </p>

      {!books ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading books…
        </div>
      ) : (
        <div className="grid lg:grid-cols-[280px_1fr] gap-6">
          <aside className="rounded-2xl border border-border bg-card p-3 h-fit lg:sticky lg:top-8">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search books…"
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm mb-2 outline-none focus:border-primary"
            />
            <div className="max-h-[70vh] overflow-y-auto space-y-1">
              {filtered.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setSelectedId(b.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                    selectedId === b.id ? "bg-primary text-primary-foreground" : "hover:bg-muted text-foreground/80"
                  }`}
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span className="truncate flex-1">{b.title}</span>
                  <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    b.isPublished ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                  }`}>
                    {b.isPublished ? "Live" : "Draft"}
                  </span>
                </button>
              ))}
              {filtered.length === 0 && <p className="text-sm text-muted-foreground px-3 py-2">No books.</p>}
            </div>
          </aside>

          <div>
            {selectedId ? (
              <BookPageManager key={selectedId} bookId={selectedId} />
            ) : (
              <p className="text-muted-foreground">Select a book to manage its pages.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}