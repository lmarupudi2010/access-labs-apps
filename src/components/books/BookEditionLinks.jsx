import React, { useEffect, useState } from "react";
import { BookOpen, FileDown } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { isCompleteBookOrStoryFile } from "@/lib/freePrintableColumns";

const LINK =
  "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10";

function fileUrl(row) {
  return String(row?.downloadUrl || "").trim();
}

// The editions a record can carry besides the reader: its Read to Myself file and
// its complete book PDF. The PDF may live on the book or on the story file stored
// beside it. Drawn only when the record actually has them.
export default function BookEditionLinks({ book }) {
  const readToMyself = String(book?.readToMyselfUrl || "").trim();
  const storedPdf = String(book?.completePdfUrl || "").trim();
  const [linkedPdf, setLinkedPdf] = useState("");

  useEffect(() => {
    if (!book?.id || storedPdf) {
      setLinkedPdf("");
      return undefined;
    }
    let cancelled = false;
    base44.entities.Printable.filter({ related_book: book.id, isPublished: true }, "sortOrder", 30)
      .then((page) => {
        if (cancelled) return;
        const list = page?.items || page || [];
        const stories = list.filter((row) => isCompleteBookOrStoryFile(row) && fileUrl(row));
        const complete = stories.find((row) => /complete book/i.test(String(row.title || "")));
        setLinkedPdf(fileUrl(complete || stories[0]));
      })
      .catch(() => {
        if (!cancelled) setLinkedPdf("");
      });
    return () => {
      cancelled = true;
    };
  }, [book?.id, storedPdf]);

  const completePdf = storedPdf || linkedPdf;
  if (!readToMyself && !completePdf) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {readToMyself && (
        <a href={readToMyself} target="_blank" rel="noopener noreferrer" className={LINK}>
          <BookOpen className="h-4 w-4" /> Read to Myself edition
        </a>
      )}
      {completePdf && (
        <a href={completePdf} target="_blank" rel="noopener noreferrer" className={LINK}>
          <FileDown className="h-4 w-4" /> Complete Book PDF
        </a>
      )}
    </div>
  );
}