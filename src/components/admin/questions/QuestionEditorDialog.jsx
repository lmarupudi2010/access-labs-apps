import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import QuestionFields from "@/components/admin/questions/QuestionFields";

const clean = (value) => String(value || "").trim();

// Reviews one book's three drafted questions: an admin reads each one, fixes the
// wording or the best answer, then approves them so a child can meet them.
export default function QuestionEditorDialog({ book, questions, open, onOpenChange, onSaved }) {
  const { toast } = useToast();
  const [drafts, setDrafts] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDrafts(
      [...questions]
        .sort((a, b) => Number(a.order) - Number(b.order))
        .map((question) => ({ ...question, options: [...(question.options || [])] }))
    );
  }, [open, questions]);

  const invalid = drafts.find((draft) => {
    const options = (draft.options || []).map(clean).filter(Boolean);
    return (
      !clean(draft.question_text) ||
      options.length < 3 ||
      !clean(draft.explanation) ||
      Number(draft.correct_option) >= (draft.options || []).length
    );
  });

  const save = async (status) => {
    if (invalid) {
      toast({ title: "One question is still incomplete", description: "Add a question, three choices, the best answer and a short explanation.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const stamp = new Date().toISOString();
      await Promise.all(
        drafts.map((draft) =>
          base44.entities.BookQuestion.update(draft.id, {
            question_text: clean(draft.question_text),
            question_type: draft.question_type,
            options: (draft.options || []).map(clean).filter(Boolean),
            correct_option: Number(draft.correct_option) || 0,
            explanation: clean(draft.explanation),
            status,
            reviewed_at: status === "approved" ? stamp : null,
          })
        )
      );
      toast({ title: status === "approved" ? "Approved" : "Saved as draft", description: `“${book.title}” is updated.` });
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast({ title: "Could not save", description: error?.message || "Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const anyDraft = drafts.some((draft) => draft.status !== "approved");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{book?.title}</DialogTitle>
          <DialogDescription>
            Read each question as a child would hear it. Only approved questions are shown at the end of the story.
          </DialogDescription>
        </DialogHeader>

        {drafts.length === 0 ? (
          <p className="text-sm text-muted-foreground">This book has no drafted questions yet.</p>
        ) : (
          <div className="space-y-4">
            {drafts.map((draft, index) => (
              <QuestionFields
                key={draft.id}
                index={index}
                draft={draft}
                onChange={(next) => setDrafts((current) => current.map((row) => (row.id === next.id ? next : row)))}
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Close</Button>
          {anyDraft ? (
            <>
              <Button variant="outline" onClick={() => save("draft")} disabled={busy || drafts.length === 0}>
                {busy ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : null} Save draft
              </Button>
              <Button onClick={() => save("approved")} disabled={busy || drafts.length === 0}>
                <CheckCircle2 className="w-4 h-4 mr-1" /> Approve all
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => save("draft")} disabled={busy || drafts.length === 0}>
              <RotateCcw className="w-4 h-4 mr-1" /> Return to draft
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}