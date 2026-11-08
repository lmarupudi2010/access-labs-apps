import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { BookOpen, Loader2, Plus, X } from "lucide-react";

// Assigns a published catalogue book to the class, with an optional due date
// and note. The picker only ever lists real titles from the Book entity.
export default function AssignBookCard({ classroomId, assignments, onChanged }) {
  const [books, setBooks] = useState([]);
  const [query, setQuery] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500)
      .then((rows) => {
        if (!cancelled) setBooks(rows || []);
      })
      .catch(() => {
        if (!cancelled) setBooks([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const assignedIds = assignments.map((a) => a.bookId);
  const matching = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books
      .filter((b) => !assignedIds.includes(b.id))
      .filter((b) => (q ? String(b.title || "").toLowerCase().includes(q) : true))
      .slice(0, 6);
  }, [books, query, assignedIds.join(",")]);

  const assign = async (bookId) => {
    setError("");
    setBusyId(bookId);
    try {
      await base44.functions.invoke("classroomTeacher", {
        action: "assign",
        classroomId,
        bookId,
        dueDate: dueDate || null,
        note: note || null,
      });
      setQuery("");
      setNote("");
      await onChanged();
    } catch (err) {
      setError(err?.response?.data?.error || "We could not assign that book.");
    } finally {
      setBusyId("");
    }
  };

  const unassign = async (assignmentId) => {
    setError("");
    try {
      await base44.functions.invoke("classroomTeacher", {
        action: "unassign",
        classroomId,
        assignmentId,
      });
      await onChanged();
    } catch (err) {
      setError(err?.response?.data?.error || "We could not remove that assignment.");
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-primary" /> Assigned books
      </h2>

      {assignments.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          No books assigned yet. Search the catalogue below.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {assignments.map((assignment) => (
            <li key={assignment.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-3">
              <div className="min-w-0">
                <Link
                  to={`/classroom/${assignment.bookId}`}
                  className="block truncate text-sm font-bold text-foreground hover:text-primary"
                >
                  {assignment.book?.title || "Assigned book"}
                </Link>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {assignment.dueDate ? `Due ${assignment.dueDate}` : "No due date"}
                  {assignment.note ? ` · ${assignment.note}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => unassign(assignment.id)}
                aria-label="Remove assignment"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
              >
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 rounded-xl bg-secondary/40 p-4">
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles"
            className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm outline-none focus:border-primary"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm outline-none focus:border-primary"
          />
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note for the class (optional)"
          maxLength={500}
          className="mt-2 w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm outline-none focus:border-primary"
        />

        {matching.length > 0 && (
          <ul className="mt-2 divide-y divide-border rounded-xl bg-card">
            {matching.map((book) => (
              <li key={book.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0 truncate text-sm text-foreground">{book.title}</span>
                <button
                  type="button"
                  onClick={() => assign(book.id)}
                  disabled={busyId === book.id}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-60"
                >
                  {busyId === book.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Assign
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="mt-2 text-sm font-semibold text-destructive">{error}</p>}
    </section>
  );
}