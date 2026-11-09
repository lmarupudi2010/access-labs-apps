import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { GraduationCap, Loader2, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import useTeacherAccess from "@/hooks/useTeacherAccess";

// "For teachers" on a book page: the standards this book has been approved for,
// the printable lesson plan, and (for a verified teacher) a one-tap way to set
// the book for a class. Nothing personal is stored here — only the book.
export default function BookTeacherStandards({ bookId }) {
  const { toast } = useToast();
  const { isTeacher, classrooms: teacherClasses } = useTeacherAccess();
  const [standards, setStandards] = useState(null);
  const [busy, setBusy] = useState("");
  const classrooms = isTeacher ? teacherClasses : [];

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const links = await base44.entities.BookStandard
        .filter({ book_id: bookId, status: "approved" })
        .catch(() => []);
      const ids = [...new Set((links || []).map((l) => l.standard_id))];
      if (ids.length === 0) {
        if (!cancelled) setStandards([]);
        return;
      }
      const rows = await base44.entities.Standard.filter({ id: { $in: ids } }).catch(() => []);
      if (!cancelled) setStandards(rows || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  const sorted = useMemo(
    () =>
      [...(standards || [])].sort((a, b) =>
        String(a.code).localeCompare(String(b.code), undefined, { numeric: true })
      ),
    [standards]
  );

  const assign = async (classroomId) => {
    setBusy(classroomId);
    try {
      await base44.functions.invoke("classroomTeacher", {
        action: "assign",
        classroomId,
        bookId,
      });
      toast({ title: "Set for the class", description: "It is now on their class reading list." });
    } catch (err) {
      toast({
        title: "Could not assign",
        description: err?.response?.data?.error || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setBusy("");
    }
  };

  const hasStandards = sorted.length > 0;
  if (!hasStandards && classrooms.length === 0 && !isTeacher) return null;

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-6">
      <h2 className="inline-flex items-center gap-2 text-lg font-extrabold text-foreground">
        <GraduationCap className="w-5 h-5 text-primary" /> For teachers
      </h2>

      {hasStandards ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {sorted.map((standard) => (
            <span
              key={standard.id}
              title={standard.description}
              className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground"
            >
              {standard.code}
              <span className="font-medium text-muted-foreground">{standard.grade}</span>
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          No standards have been approved for this story yet.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link
          to={`/lesson-plan/${bookId}`}
          className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground hover:border-primary"
        >
          Printable lesson plan
        </Link>

        {classrooms.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Set for:</span>
            {classrooms.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => assign(room.id)}
                disabled={busy === room.id}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60"
              >
                {busy === room.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                {room.className}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}