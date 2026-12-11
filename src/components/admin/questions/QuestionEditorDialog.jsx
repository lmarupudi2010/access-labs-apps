import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { CheckCircle2, Loader2, Plus, RotateCcw, Sparkles } from "lucide-react";
import QuestionFields from "@/components/admin/questions/QuestionFields";
import { QUIZ_MAX, draftProblem, reviewProblem } from "@/lib/letsTalkQuiz";

const clean = (value) => String(value || "").trim();
const NEW_PREFIX = "new-";

const blankQuestion = (n) => ({
  id: `${NEW_PREFIX}${Date.now()}-${n}`,
  question_type: "recall",
  question_text: "",
  options: ["", "", ""],
  correct_option: 0,
  explanation: "",
  source_prompt: "",
  status: "draft",
});

// Reviews one book's Let's Talk quiz: an admin reads each question, fixes the
// wording or the best answer, adds or removes questions (three to five), then
// approves them so a child can meet them.
export default function QuestionEditorDialog({ book, questions, open, onOpenChange, onSaved }) {
  const { toast } = useToast();
  const [drafts, setDrafts] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDrafts(
      [...questions]
        .sort((a, b) => Number(a.order) - Number(b.order))
        .map((question) => ({ ...question, options: [...(question.options || [])] }))
    );
    setRemoved([]);
  }, [open, questions]);

  const save = async (status) => {
    const problem = status === "approved" ? reviewProblem(drafts) : draftProblem(drafts);
    if (problem) {
      toast({ title: "Not ready to save", description: problem, variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const stamp = new Date().toISOString();
      const record = (draft, index) => ({
        question_text: clean(draft.question_text),
        question_type: draft.question_type,
        options: (draft.options || []).map(clean),
        correct_option: Number(draft.correct_option) || 0,
        explanation: clean(draft.explanation),
        source_prompt: clean(draft.source_prompt),
        order: index + 1,
        status,
        reviewed_at: status === "approved" ? stamp : null,
      });
      await Promise.all([
        ...removed.map((id) => base44.entities.BookQuestion.delete(id)),
        ...drafts.map((draft, index) =>
          String(draft.id).startsWith(NEW_PREFIX)
            ? base44.entities.BookQuestion.create({ ...record(draft, index), book_id: book.id })
            : base44.entities.BookQuestion.update(draft.id, record(draft, index))
        ),
      ]);
      toast({ title: status === "approved" ? "Approved" : "Saved as draft", description: `“${book.title}” is updated.` });
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast({ title: "Could not save", description: error?.message || "Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  // Writes a fresh draft from the book's Let's Talk content in place of the
  // current drafts. Only offered while nothing is approved.
  const redraft = async () => {
    setBusy(true);
    try {
      await base44.functions.invoke("draftBookQuestions", { bookId: book.id });
      toast({ title: "New draft written", description: `Review “${book.title}” before approving.` });
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Could not draft",
        description: error?.response?.data?.error || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = (id) => {
    setDrafts((current) => current.filter((row) => row.id !== id));
    if (!String(id).startsWith(NEW_PREFIX)) setRemoved((current) => [...current, id]);
  };

  const anyDraft = drafts.length === 0 || drafts.some((draft) => draft.status !== "approved");
  const anyApproved = questions.some((question) => question.status === "approved");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{book?.title}</DialogTitle>
          <DialogDescription>
            Read each question as a child would hear it. A Let's Talk quiz has three to five questions, and only
            approved questions are shown at the end of the story.
          </DialogDescription>
        </DialogHeader>

        {drafts.length === 0 ? (
          <p className="text-sm text-muted-foreground">This book has no questions yet.</p>
        ) : (
          <div className="space-y-4">
            {drafts.map((draft, index) => (
              <QuestionFields
                key={draft.id}
                index={index}
                draft={draft}
                onChange={(next) => setDrafts((current) => current.map((row) => (row.id === next.id ? next : row)))}
                onRemove={() => remove(draft.id)}
              />
            ))}
          </div>
        )}

        {drafts.length < QUIZ_MAX && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => setDrafts((current) => [...current, blankQuestion(current.length)])}
            disabled={busy}
          >
            <Plus className="w-4 h-4 mr-1" /> Add a question ({drafts.length} of {QUIZ_MAX})
          </Button>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          {!anyApproved && (
            <Button variant="ghost" className="mr-auto" onClick={redraft} disabled={busy}>
              <Sparkles className="w-4 h-4 mr-1" /> Draft again from Let's Talk
            </Button>
          )}
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Close</Button>
          {anyDraft ? (
            <>
              <Button variant="outline" onClick={() => save("draft")} disabled={busy}>
                {busy ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : null} Save draft
              </Button>
              <Button onClick={() => save("approved")} disabled={busy || drafts.length === 0}>
                <CheckCircle2 className="w-4 h-4 mr-1" /> Approve all
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => save("draft")} disabled={busy}>
                <RotateCcw className="w-4 h-4 mr-1" /> Return to draft
              </Button>
              <Button onClick={() => save("approved")} disabled={busy}>
                <CheckCircle2 className="w-4 h-4 mr-1" /> Save approved
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
