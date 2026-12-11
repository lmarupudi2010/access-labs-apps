import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, PenLine } from "lucide-react";

// One book's row on the questions screen: how many of its Let's Talk quiz
// questions are approved, and the one action that moves it forward — draft, or
// review.
export default function QuestionBookRow({ book, approved, draft, onReview, onDraft, busy }) {
  const ready = approved > 0 && draft === 0;
  const tone = ready
    ? "bg-emerald-100 text-emerald-800"
    : draft > 0
      ? "bg-amber-100 text-amber-900"
      : "bg-muted text-muted-foreground";

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-foreground">{book.title}</p>
        <p className="text-xs text-muted-foreground">
          {approved > 0 ? `${approved} of ${approved + draft} approved` : "Nothing approved"}
          {draft > 0 ? ` · ${draft} waiting to be read` : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Badge className={tone} variant="secondary">
          {ready ? "Live for children" : draft > 0 ? "Needs review" : "No questions yet"}
        </Badge>
        {draft > 0 || approved > 0 ? (
          <Button size="sm" variant="outline" onClick={onReview} disabled={busy}>
            <PenLine className="w-4 h-4 mr-1" /> Review
          </Button>
        ) : (
          <Button size="sm" onClick={onDraft} disabled={busy}>
            {busy ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1" />}
            Draft from Let's Talk
          </Button>
        )}
      </div>
    </li>
  );
}