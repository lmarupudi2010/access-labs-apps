import React, { useEffect, useState } from "react";
import { BookOpen, FileDown } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { promoPassToken } from "@/lib/promoPass";

const LINK =
  "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10";

// The Read to Myself file and the complete PDF. The public book record does
// not carry those addresses; they are returned only after an access check.
export default function BookEditionLinks({ book }) {
  const [files, setFiles] = useState(null);

  useEffect(() => {
    if (!book?.id) return undefined;
    let cancelled = false;
    base44.functions
      .invoke("getEditionFiles", { bookId: book.id, guestPassToken: promoPassToken() })
      .then((res) => {
        if (!cancelled) setFiles(res?.data || {});
      })
      .catch(() => {
        if (!cancelled) setFiles({});
      });
    return () => {
      cancelled = true;
    };
  }, [book?.id]);

  const readToMyself = String(files?.readToMyselfUrl || "").trim();
  const completePdf = String(files?.completePdfUrl || "").trim();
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
