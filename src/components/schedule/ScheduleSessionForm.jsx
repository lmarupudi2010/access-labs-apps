import React, { useState, useEffect } from "react";
import { CalendarPlus, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { getActiveProfileId } from "@/lib/readerProfiles";

export default function ScheduleSessionForm({ books, initialBookId, userId, onCreated }) {
  const [bookId, setBookId] = useState(initialBookId || "");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("19:00");
  const [durationMin, setDurationMin] = useState(15);
  const [recurrence, setRecurrence] = useState("none");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialBookId) setBookId(initialBookId);
  }, [initialBookId]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!bookId) { setError("Please select a book."); return; }
    if (!date) { setError("Please pick a date."); return; }
    if (!userId) { setError("Please sign in to schedule."); return; }

    const scheduledDateTime = new Date(`${date}T${time}`).toISOString();
    const book = books.find((b) => b.id === bookId);

    setSubmitting(true);
    try {
      await base44.entities.ReadingSession.create({
        userId,
        // A session scheduled while a child profile is active belongs to it.
        profileId: getActiveProfileId() || null,
        bookId,
        bookTitle: book?.title || "Reading Session",
        scheduledDateTime,
        durationMin: Number(durationMin),
        recurrence,
        notes: notes.trim(),
        calendarSynced: false,
      });
      onCreated();
      setNotes("");
      setDate("");
    } catch (err) {
      setError(err.message || "Failed to schedule session.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full px-4 py-3 rounded-xl border border-border bg-card outline-none focus:border-primary transition-colors";

  return (
    <form onSubmit={submit} className="rounded-2xl bg-card border border-border p-6 soft-shadow space-y-4">
      <h2 className="text-lg font-bold text-foreground">Schedule a Session</h2>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1.5">Book</label>
        <select value={bookId} onChange={(e) => setBookId(e.target.value)} className={inputCls}>
          <option value="">Select a book…</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>{b.title}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">Time</label>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">Duration</label>
          <select value={durationMin} onChange={(e) => setDurationMin(e.target.value)} className={inputCls}>
            <option value={15}>15 minutes</option>
            <option value={20}>20 minutes</option>
            <option value={30}>30 minutes</option>
            <option value={45}>45 minutes</option>
            <option value={60}>60 minutes</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">Repeat</label>
          <select value={recurrence} onChange={(e) => setRecurrence(e.target.value)} className={inputCls}>
            <option value="none">One-time</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1.5">Notes (optional)</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className={`${inputCls} resize-none`}
          placeholder="e.g. bedtime reading, after dinner…"
        />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors disabled:opacity-60"
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarPlus className="w-4 h-4" />}
        {submitting ? "Scheduling…" : "Schedule Session"}
      </button>
    </form>
  );
}