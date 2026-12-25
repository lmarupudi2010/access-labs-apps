import React, { useEffect, useState } from "react";
import { format } from "date-fns";
import { base44 } from "@/api/base44Client";
import { StarDisplay } from "@/components/reviews/StarRating";
import PrintableFeedbackForm from "@/components/printables/PrintableFeedbackForm";

// The parent feedback on a printable: the notes we have read and approved, then
// one simple box to rate the sheet and say how useful it was. The notes come from
// the server, which only ever returns approved ones; a new note waits for an
// admin before it appears here.
export default function PrintableFeedbackSection({ printableType, printableId, printableTitle }) {
  const [notes, setNotes] = useState(null); // null while the first read is in flight
  const [summary, setSummary] = useState({ count: 0, average: 0 });

  useEffect(() => {
    if (!printableId) return undefined;
    let alive = true;
    base44.functions
      .invoke("getPrintableFeedback", { printableType, printableId })
      .then((res) => {
        if (!alive) return;
        const data = res?.data || {};
        setNotes(Array.isArray(data.items) ? data.items : []);
        setSummary({ count: Number(data.count) || 0, average: Number(data.average) || 0 });
      })
      .catch(() => {
        if (alive) setNotes([]);
      });
    return () => {
      alive = false;
    };
  }, [printableType, printableId]);

  return (
    <section id="feedback" className="mt-14 scroll-mt-24">
      {notes !== null && notes.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">Parent feedback</h2>
            <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <StarDisplay value={summary.average} />
              <span className="font-semibold text-foreground">{summary.average.toFixed(1)}</span>
              <span>
                · {summary.count} {summary.count === 1 ? "note" : "notes"}
              </span>
            </span>
          </div>
          <ul className="mt-5 space-y-4">
            {notes.map((note) => (
              <li key={note.id} className="rounded-2xl border border-border bg-card p-5 soft-shadow">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StarDisplay value={note.rating} />
                    <span className="text-sm font-semibold text-foreground">{note.name || "A parent"}</span>
                  </div>
                  {note.created_date && (
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(note.created_date), "MMM d, yyyy")}
                    </span>
                  )}
                </div>
                {note.comment ? (
                  <p className="mt-3 leading-relaxed text-foreground/85 whitespace-pre-wrap">{note.comment}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}

      <PrintableFeedbackForm
        printableType={printableType}
        printableId={printableId}
        printableTitle={printableTitle}
        heading="How useful was this sheet?"
        intro="Rate it and add a comment for other families. We read every note and show the helpful ones here. No account needed."
        commentLabel="Your comment"
        commentPlaceholder="e.g. We used the counting page on a rainy afternoon and it kept my five-year-old busy for twenty minutes."
      />
    </section>
  );
}