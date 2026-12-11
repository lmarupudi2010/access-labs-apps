import React, { useEffect, useState } from "react";
import { BookOpen, FileDown } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { isCompleteBookOrStoryFile } from "@/lib/freePrintableColumns";
import { useDownloadableIds } from "@/lib/protectedDownloads";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";

const LINK =
  "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10";

// The editions a record can carry besides the reader: its Read to Myself file and
// its complete book PDF. The PDF may live on the book or on the story file stored
// beside it. Drawn only when the record actually has them. The PDF is handed over
// by the server, which gives everyone else its sample pages.
export default function BookEditionLinks({ book }) {
  const readToMyself = String(book?.readToMyselfUrl || "").trim();
  const bookFiles = useDownloadableIds("book");
  const printableFiles = useDownloadableIds("printable");
  const storedPdf = Boolean(book?.id && bookFiles?.has(String(book.id)));
  const [linkedPdf, setLinkedPdf] = useState("");

  useEffect(() => {
    if (!book?.id || storedPdf || !printableFiles) {
      setLinkedPdf("");
      return undefined;
    }
    let cancelled = false;
    base44.entities.Printable.filter({ related_book: book.id, isPublished: true }, "sortOrder", 30)
      .then((page) => {
        if (cancelled) return;
        const list = page?.items || page || [];
        const stories = list.filter((row) => isCompleteBookOrStoryFile(row) && printableFiles.has(String(row.id)));
        const complete = stories.find((row) => /complete book/i.test(String(row.title || "")));
        setLinkedPdf((complete || stories[0])?.id || "");
      })
      .catch(() => {
        if (!cancelled) setLinkedPdf("");
      });
    return () => {
      cancelled = true;
    };
  }, [book?.id, storedPdf, printableFiles]);

  if (!readToMyself && !storedPdf && !linkedPdf) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {readToMyself && (
        <a href={readToMyself} target="_blank" rel="noopener noreferrer" className={LINK}>
          <BookOpen className="h-4 w-4" /> Read to Myself edition
        </a>
      )}
      {(storedPdf || linkedPdf) && (
        <ProtectedDownloadButton
          kind={storedPdf ? "book" : "printable"}
          id={storedPdf ? book.id : linkedPdf}
          title={book?.title}
          label="Complete Book PDF"
          icon={<FileDown className="h-4 w-4" />}
          className={`${LINK} disabled:opacity-60`}
        />
      )}
    </div>
  );
}