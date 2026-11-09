import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Check, Loader2, Sparkles, Trash2, X } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { sortStandards } from "@/lib/standards";

// Admin tool for the standards work: pick a book, let the tool suggest the
// standards its own text, themes and questions support, then approve or reject
// each one. Only an approved link ever reaches a teacher.
export default function AdminStandards() {
  const { toast } = useToast();
  const [books, setBooks] = useState([]);
  const [standards, setStandards] = useState([]);
  const [links, setLinks] = useState([]);
  const [bookId, setBookId] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  const [manualId, setManualId] = useState("");

  const loadLinks = async () => {
    const rows = await base44.entities.BookStandard.filter({}, "-created_date", 500).catch(() => []);
    setLinks(rows || []);
  };

  useEffect(() => {
    (async () => {
      const [bookRows, standardRows] = await Promise.all([
        base44.entities.Book.filter({ isPublished: true }, "title", 300).catch(() => []),
        base44.entities.Standard.list("-created_date", 200).catch(() => []),
      ]);
      setBooks(bookRows || []);
      setStandards(sortStandards(standardRows || []));
      await loadLinks();
    })();
  }, []);

  useEffect(() => {
    if (!bookId && books.length > 0) setBookId(books[0].id);
  }, [books, bookId]);

  const standardById = useMemo(() => {
    const map = {};
    standards.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [standards]);

  const bookLinks = links.filter((l) => l.book_id === bookId);
  const suggested = bookLinks.filter((l) => l.status !== "approved");
  const approved = bookLinks.filter((l) => l.status === "approved");
  const selectedBook = books.find((b) => b.id === bookId) || null;

  const countFor = (id) => {
    const rows = links.filter((l) => l.book_id === id);
    return {
      approved: rows.filter((r) => r.status === "approved").length,
      suggested: rows.filter((r) => r.status !== "approved").length,
    };
  };

  const suggest = async () => {
    if (!bookId) return;
    setBusy("suggest");
    try {
      const res = await base44.functions.invoke("bookStandards", { action: "suggest", bookId });
      await loadLinks();
      const created = res?.data?.created || [];
      toast({
        title: created.length ? `${created.length} standard(s) suggested` : "Nothing new to suggest",
        description: created.length
          ? "Read each one below, then approve or reject it."
          : res?.data?.message || "This book is already tagged with everything the tool found.",
      });
    } catch {
      toast({ title: "Could not suggest standards", variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const approve = async (link) => {
    setBusy(link.id);
    try {
      await base44.entities.BookStandard.update(link.id, { status: "approved" });
      await loadLinks();
    } catch {
      toast({ title: "Could not approve", variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const remove = async (link) => {
    setBusy(link.id);
    try {
      await base44.entities.BookStandard.delete(link.id);
      await loadLinks();
    } catch {
      toast({ title: "Could not remove", variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const addManual = async () => {
    if (!manualId || !bookId) return;
    setBusy("manual");
    try {
      await base44.entities.BookStandard.create({
        book_id: bookId,
        standard_id: manualId,
        status: "approved",
        reason: "Added by an admin.",
      });
      setManualId("");
      await loadLinks();
    } catch {
      toast({ title: "Could not add that standard", variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => (q ? String(b.title || "").toLowerCase().includes(q) : true));
  }, [books, query]);

  return (
    <div>
      <h1 className="text-2xl font-extrabold text-foreground">Standards</h1>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
        Pick a book and let the tool suggest the Common Core and CASEL standards its own text,
        themes and questions support. Nothing is shown to a teacher until you approve it.
      </p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[300px_1fr] lg:items-start">
        <div className="rounded-2xl border border-border bg-card p-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search books…"
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
          />
          <div className="mt-3 max-h-[520px] space-y-1 overflow-y-auto">
            {filteredBooks.map((book) => {
              const counts = countFor(book.id);
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => setBookId(book.id)}
                  className={`w-full rounded-xl px-3 py-2 text-left text-sm ${
                    book.id === bookId ? "bg-secondary font-bold text-foreground" : "hover:bg-muted"
                  }`}
                >
                  <span className="block truncate">{book.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {counts.approved} approved · {counts.suggested} to review
                  </span>
                </button>
              );
            })}
            {filteredBooks.length === 0 && (
              <p className="px-2 py-4 text-sm text-muted-foreground">No books match that search.</p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-extrabold text-foreground">{selectedBook?.title || "Choose a book"}</h2>
              <button
                type="button"
                onClick={suggest}
                disabled={!bookId || !!busy}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50"
              >
                {busy === "suggest" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Suggest standards
              </button>
            </div>

            <h3 className="mt-5 text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
              To review ({suggested.length})
            </h3>
            <ul className="mt-2 space-y-2">
              {suggested.length === 0 && (
                <li className="text-sm text-muted-foreground">Nothing waiting for a review.</li>
              )}
              {suggested.map((link) => {
                const standard = standardById[link.standard_id];
                return (
                  <li key={link.id} className="rounded-xl border border-border p-3">
                    <p className="text-sm font-bold text-foreground">
                      {standard?.code || "Unknown standard"}
                      <span className="ml-2 text-xs font-medium text-muted-foreground">
                        {standard?.grade}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{standard?.description}</p>
                    {link.reason && (
                      <p className="mt-1 text-xs font-semibold text-primary">{link.reason}</p>
                    )}
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => approve(link)}
                        disabled={busy === link.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(link)}
                        disabled={busy === link.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-bold disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <h3 className="mt-5 text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
              Approved ({approved.length})
            </h3>
            <ul className="mt-2 space-y-2">
              {approved.length === 0 && (
                <li className="text-sm text-muted-foreground">No standards approved for this book yet.</li>
              )}
              {approved.map((link) => {
                const standard = standardById[link.standard_id];
                return (
                  <li
                    key={link.id}
                    className="flex items-start justify-between gap-3 rounded-xl bg-secondary/60 p-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {standard?.code}
                        <span className="ml-2 text-xs font-medium text-muted-foreground">
                          {standard?.grade}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{standard?.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(link)}
                      disabled={busy === link.id}
                      aria-label={`Remove ${standard?.code}`}
                      className="rounded-lg border border-border p-1.5 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mt-5 border-t border-border pt-4">
              <label className="block text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                Add a standard by hand
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                <select
                  value={manualId}
                  onChange={(e) => setManualId(e.target.value)}
                  className="min-w-[240px] flex-1 rounded-xl border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Choose a standard…</option>
                  {standards.map((standard) => (
                    <option key={standard.id} value={standard.id}>
                      {standard.code} · {standard.grade}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addManual}
                  disabled={!manualId || busy === "manual"}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-bold disabled:opacity-50"
                >
                  Add as approved
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}