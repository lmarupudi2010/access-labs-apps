import React, { useCallback, useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Sparkles } from "lucide-react";
import QuestionBookRow from "@/components/admin/questions/QuestionBookRow";
import QuestionEditorDialog from "@/components/admin/questions/QuestionEditorDialog";

const FILTERS = [
  { key: "all", label: "All books" },
  { key: "none", label: "Needs questions" },
  { key: "review", label: "To review" },
  { key: "approved", label: "Approved" },
];

async function loadAll(entity, query, sort) {
  const rows = [];
  let cursor;
  for (let page = 0; page < 10; page += 1) {
    const result = await entity.filter(query, { sort, limit: 500, cursor });
    rows.push(...(result?.items || []));
    if (!result?.has_more || !result?.next_cursor) break;
    cursor = result.next_cursor;
  }
  return rows;
}

// The review screen for the Let's Talk quiz. Drafts are written from each book's
// Let's Talk content and checked against its own text; an admin reads them here,
// fixes the wording, and approves them. Only approved questions reach a child.
export default function AdminBookQuestions() {
  const { toast } = useToast();
  const [books, setBooks] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [drafting, setDrafting] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [bookRows, questionRows] = await Promise.all([
      loadAll(base44.entities.Book, { isPublished: true }, "title").catch(() => []),
      loadAll(base44.entities.BookQuestion, {}, "book_id").catch(() => []),
    ]);
    setBooks(bookRows);
    setQuestions(questionRows);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const byBook = useMemo(() => {
    const map = new Map();
    questions.forEach((question) => {
      const entry = map.get(question.book_id) || { approved: 0, draft: 0, list: [] };
      if (question.status === "approved") entry.approved += 1;
      else entry.draft += 1;
      entry.list.push(question);
      map.set(question.book_id, entry);
    });
    return map;
  }, [questions]);

  const counts = useMemo(() => {
    let none = 0;
    let review = 0;
    let approved = 0;
    books.forEach((book) => {
      const entry = byBook.get(book.id);
      if (!entry) none += 1;
      else if (entry.draft > 0) review += 1;
      else approved += 1;
    });
    return { none, review, approved };
  }, [books, byBook]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return books.filter((book) => {
      if (term && !book.title.toLowerCase().includes(term)) return false;
      const entry = byBook.get(book.id);
      if (filter === "none") return !entry;
      if (filter === "review") return Boolean(entry && entry.draft > 0);
      if (filter === "approved") return Boolean(entry && entry.approved > 0 && entry.draft === 0);
      return true;
    });
  }, [books, byBook, filter, search]);

  const draftOne = async (book) => {
    setBusyId(book.id);
    try {
      await base44.functions.invoke("draftBookQuestions", { bookId: book.id });
      toast({ title: "Draft questions written", description: `Review “${book.title}” before approving.` });
      await load();
    } catch (error) {
      toast({
        title: "Could not draft",
        description: error?.response?.data?.error || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const draftBatch = async () => {
    setDrafting(true);
    try {
      const response = await base44.functions.invoke("draftBookQuestions", { limit: 5 });
      const data = response?.data || {};
      toast({
        title: `${data.drafted || 0} book${data.drafted === 1 ? "" : "s"} drafted`,
        description: [
          data.drafted ? `${data.fromLetsTalk || 0} from Let's Talk prompts, the rest from the story text.` : "",
          data.remaining ? `${data.remaining} still have no questions.` : "Every published book now has questions to review.",
        ]
          .filter(Boolean)
          .join(" "),
      });
      await load();
    } catch (error) {
      toast({
        title: "Could not draft",
        description: error?.response?.data?.error || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">Let's Talk quizzes</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Three to five questions after the last page of a book. Drafts are written from each book's Let's Talk
            prompts and checked against its own text — read them, fix anything, then approve. Only approved questions
            are ever shown to a child.
          </p>
        </div>
        <Button onClick={draftBatch} disabled={drafting}>
          {drafting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1" />}
          Draft for 5 more books
        </Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Needs questions", value: counts.none },
          { label: "Waiting for review", value: counts.review },
          { label: "Approved", value: counts.approved },
        ].map((tile) => (
          <div key={tile.label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{tile.label}</p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">{tile.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((option) => (
            <Button
              key={option.key}
              size="sm"
              variant={filter === option.key ? "default" : "outline"}
              onClick={() => setFilter(option.key)}
            >
              {option.label}
            </Button>
          ))}
        </div>
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search a book title"
          className="w-full sm:w-64"
        />
      </div>

      {loading ? (
        <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading books…
        </p>
      ) : visible.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No books match this view.
        </p>
      ) : (
        <ul className="space-y-2">
          {visible.map((book) => {
            const entry = byBook.get(book.id);
            return (
              <QuestionBookRow
                key={book.id}
                book={book}
                approved={entry?.approved || 0}
                draft={entry?.draft || 0}
                busy={busyId === book.id}
                onDraft={() => draftOne(book)}
                onReview={() => setEditing({ book, questions: entry?.list || [] })}
              />
            );
          })}
        </ul>
      )}

      {editing && (
        <QuestionEditorDialog
          book={editing.book}
          questions={editing.questions}
          open={Boolean(editing)}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          onSaved={load}
        />
      )}
    </div>
  );
}