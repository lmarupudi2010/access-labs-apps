import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, FileDown, Lock } from "lucide-react";
import { base44 } from "@/api/base44Client";

const LINK =
  "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10";
const LOCKED =
  "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-muted/40 px-4 py-2 text-sm font-semibold text-muted-foreground";

// The editions a record can carry besides the reader: its Read to Myself file and
// its complete book PDF. On a paid book their addresses are not in the public
// record; the server hands them out only to a reader whose purchase or
// membership covers the book, and tells everyone else which files come with it.
export default function BookEditionLinks({ book }) {
  const [state, setState] = useState(null);

  useEffect(() => {
    if (!book?.id) {
      setState(null);
      return undefined;
    }
    let cancelled = false;
    base44.functions
      .invoke("getBookFiles", { bookId: book.id })
      .then((res) => {
        if (!cancelled) setState(res?.data || null);
      })
      .catch(() => {
        if (!cancelled) setState(null);
      });
    return () => {
      cancelled = true;
    };
  }, [book?.id]);

  if (!state) return null;
  const available = state.available || {};
  if (!available.readToMyself && !available.completePdf) return null;

  if (!state.unlocked) {
    const names = [
      available.readToMyself && "the Read to Myself edition",
      available.completePdf && "the complete book PDF",
    ].filter(Boolean);
    return (
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className={LOCKED}>
          <Lock className="h-4 w-4" /> Comes with {names.join(" and ")}
        </span>
        {state.reason === "auth_required" && (
          <Link to="/login" className="text-sm font-semibold text-primary underline">
            Already bought it? Sign in
          </Link>
        )}
      </div>
    );
  }

  const files = state.files || {};
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {files.readToMyself && (
        <a href={files.readToMyself} target="_blank" rel="noopener noreferrer" className={LINK}>
          <BookOpen className="h-4 w-4" /> Read to Myself edition
        </a>
      )}
      {files.completePdf && (
        <a href={files.completePdf} target="_blank" rel="noopener noreferrer" className={LINK}>
          <FileDown className="h-4 w-4" /> Complete Book PDF
        </a>
      )}
    </div>
  );
}
