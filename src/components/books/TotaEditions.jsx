import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, FileDown, Headphones } from "lucide-react";
import { totaEditions } from "@/lib/totaEditions";

const ACTION =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold";

// The two editions of an Ask Tota book, side by side, plus the free guide for
// grown-ups. Both editions open in the site's own reader.
export default function TotaEditions({ book }) {
  const editions = totaEditions(book);
  // On a paid book the edition addresses are not in the public record; the
  // hasReadForMe / hasReadToMyself flags say the editions exist. Both buttons
  // open the site's own reader, which checks access before loading a file.
  const readForMe = editions.readForMe || book?.hasReadForMe === true;
  const readToMyself =
    editions.readToMyself ||
    String(book?.readToMyselfUrl || "").trim() ||
    book?.hasReadToMyself === true;
  const { guide } = editions;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {readForMe && (
        <Link
          to={`/read-along/${book.id}?edition=read`}
          className={`${ACTION} bg-primary text-primary-foreground hover:bg-primary/90`}
        >
          <Headphones className="h-4 w-4" /> Read for Me
        </Link>
      )}
      {readToMyself && (
        <Link
          to={`/read-along/${book.id}?edition=myself`}
          className={`${ACTION} border border-primary/40 bg-primary/5 text-primary hover:bg-primary/10`}
        >
          <BookOpen className="h-4 w-4" /> Read to Myself
        </Link>
      )}
      {guide && (
        <a
          href={guide}
          target="_blank"
          rel="noopener noreferrer"
          className={`${ACTION} bg-accent text-accent-foreground hover:bg-accent/90`}
        >
          <FileDown className="h-4 w-4" /> Parents and Teachers Guide (PDF)
        </a>
      )}
    </div>
  );
}