import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Headphones, Mic, HelpCircle, Search, Loader2, ShieldAlert } from "lucide-react";

const arr = (x) => (x && x.items ? x.items : x) || [];

function Stat({ label, value, Icon }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
        <Icon className="w-4 h-4" /> {label}
      </div>
      <div className="mt-1 text-2xl font-extrabold text-foreground">{value}</div>
    </div>
  );
}

function BookTable({ rows, emptyText }) {
  if (rows.length === 0) {
    return <p className="mt-3 text-sm text-muted-foreground">{emptyText}</p>;
  }
  return (
    <div className="mt-3 overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-semibold">Book</th>
            <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Pages with audio</th>
            <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Voices</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-2.5 text-foreground">{r.title}</td>
              <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{r.pages}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{r.voices || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Narration coverage, computed only from real records:
//   • ReadAlongTiming.audio_url — the per-book record written when narration
//     audio is generated for a page (book_id + page_index + voice).
//   • BookPage.narrationUrl — a page's own recorded audio URL.
//   • NarrationCache — shared audio clips keyed by a hash of the page text, so
//     they cannot be attributed to a book; reported as a count + TO CONFIRM.
//   • UserBookRecording — a parent's own private recordings, per account.
export default function AdminNarrationCoverage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState([]);
  const [recordingMap, setRecordingMap] = useState({});
  const [pageAudioMap, setPageAudioMap] = useState({});
  const [cacheCount, setCacheCount] = useState(0);
  const [userRecordingCount, setUserRecordingCount] = useState(0);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const [bookPage, timingPage, pageAudio, cacheRows, userRecs] = await Promise.all([
          base44.entities.Book.list("-created_date", 500),
          base44.entities.ReadAlongTiming.list("-created_date", 3000),
          base44.entities.BookPage.filter({ narrationUrl: { $ne: null } }, { limit: 2000 }),
          base44.entities.NarrationCache.count({}),
          base44.entities.UserBookRecording.count({}),
        ]);
        if (cancelled) return;

        const perBook = {};
        for (const row of arr(timingPage)) {
          if (!row.audio_url) continue;
          const key = row.book_id;
          if (!key) continue;
          if (!perBook[key]) perBook[key] = { pages: 0, voices: new Set() };
          perBook[key].pages += 1;
          if (row.voice) perBook[key].voices.add(row.voice);
        }
        const pageAudioCount = {};
        for (const p of arr(pageAudio)) {
          if (!p.bookId) continue;
          pageAudioCount[p.bookId] = (pageAudioCount[p.bookId] || 0) + 1;
        }

        setBooks(
          arr(bookPage).map((b) => ({
            id: b.id,
            title: b.title || "Untitled",
            status: b.status || "published",
          }))
        );
        setRecordingMap(perBook);
        setPageAudioMap(pageAudioCount);
        setCacheCount(cacheRows || 0);
        setUserRecordingCount(userRecs || 0);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isAdmin]);

  const rows = useMemo(() => {
    return books.map((b) => {
      const rec = recordingMap[b.id];
      const timingPages = rec?.pages || 0;
      const pageAudioPages = pageAudioMap[b.id] || 0;
      const pages = timingPages + pageAudioPages;
      return {
        id: b.id,
        title: b.title,
        pages,
        voices: rec ? Array.from(rec.voices).join(", ") : "",
        recorded: pages > 0,
        partial: pages > 0 && pages < 3,
      };
    });
  }, [books, recordingMap, pageAudioMap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => r.title.toLowerCase().includes(q)) : rows;
  }, [rows, query]);

  const recordedRows = filtered.filter((r) => r.recorded);
  const deviceRows = filtered.filter((r) => !r.recorded);

  if (!isAdmin) {
    return (
      <div className="container-pad mx-auto max-w-xl py-16 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-muted text-muted-foreground mb-5">
          <ShieldAlert className="w-8 h-8" strokeWidth={1.5} />
        </div>
        <h1 className="text-2xl font-extrabold text-foreground">Admins only</h1>
        <p className="mt-2 text-muted-foreground">
          This report lists narration coverage for the whole catalogue and is visible to
          administrators only.
        </p>
      </div>
    );
  }

  return (
    <div className="container-pad mx-auto max-w-5xl py-8">
      <h1 className="text-3xl font-extrabold text-foreground">Narration coverage</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Computed from real records only: <strong>ReadAlongTiming</strong> rows that carry an
        audio URL (keyed by book, page and voice) and <strong>BookPage.narrationUrl</strong>.
      </p>

      {loading ? (
        <div className="mt-10 flex items-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading records…
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Books" value={rows.length} Icon={Headphones} />
            <Stat label="With recorded narration" value={rows.filter((r) => r.recorded).length} Icon={Mic} />
            <Stat label="Device voice only" value={rows.filter((r) => !r.recorded).length} Icon={HelpCircle} />
            <Stat label="Cached clips (unattributable)" value={cacheCount} Icon={HelpCircle} />
          </div>

          <div className="mt-5 relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by title"
              className="w-full h-11 pl-9 pr-3 rounded-xl border border-input bg-card text-sm"
            />
          </div>

          <section className="mt-8">
            <h2 className="text-lg font-bold text-foreground">
              Recorded narration ({recordedRows.length})
            </h2>
            <BookTable
              rows={recordedRows.map((r) => ({ id: r.id, title: r.title, pages: r.pages, voices: r.voices }))}
              emptyText="No book currently has recorded narration in these records."
            />
          </section>

          <section className="mt-8">
            <h2 className="text-lg font-bold text-foreground">
              No recording — device voice ({deviceRows.length})
            </h2>
            <BookTable
              rows={deviceRows.map((r) => ({ id: r.id, title: r.title, pages: 0, voices: "" }))}
              emptyText="Every book in the filtered list has recorded narration."
            />
          </section>

          <section className="mt-8 rounded-2xl border border-accent/40 bg-accent/10 p-5">
            <h2 className="text-lg font-bold text-foreground">TO CONFIRM</h2>
            <ul className="mt-2 space-y-2 text-sm text-foreground/80 list-disc pl-5">
              <li>
                <strong>NarrationCache holds {cacheCount} cached clips</strong>, keyed by a hash of
                the page text + voice + language. That key does not contain a book, so a cached
                clip cannot be traced to the book it came from — a book listed as “device voice”
                may still have cached audio for some pages. Confirm by opening the book.
              </li>
              <li>
                <strong>UserBookRecording has {userRecordingCount} records.</strong> These are a
                parent&rsquo;s own private recordings, not published narration, and are counted
                separately rather than as coverage.
              </li>
              <li>
                “Pages with audio” counts the pages that have a recorded timing row; a book can be
                listed as recorded while only some of its pages are. Partial coverage is not
                inferred beyond the counts shown.
              </li>
            </ul>
          </section>
        </>
      )}
    </div>
  );
}