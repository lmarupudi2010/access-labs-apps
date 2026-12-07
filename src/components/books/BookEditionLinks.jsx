import React from "react";
import { BookOpen, FileDown } from "lucide-react";

const LINK =
  "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10";

// The editions a record can carry besides the reader: its Read to Myself file and
// its complete book PDF. Drawn only when the record actually has them, so every
// title without them keeps exactly the page it had.
export default function BookEditionLinks({ book }) {
  const readToMyself = String(book?.readToMyselfUrl || "").trim();
  const completePdf = String(book?.completePdfUrl || "").trim();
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