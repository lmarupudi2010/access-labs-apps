import React from "react";
import { Link } from "react-router-dom";
import { Award, CheckCircle2, BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";

// A digital badge awarded for completing a story — the book cover with a
// completed seal, ribbon, and the date it was earned.
export default function BadgeCard({ book, finishedDate }) {
  const date = finishedDate
    ? new Date(finishedDate).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <Link
      to={`/Catalog/Books/${book.id}`}
      className="group block rounded-2xl bg-card border border-border soft-shadow overflow-hidden hover:-translate-y-1 transition-transform duration-300"
    >
      <div className="relative aspect-[4/5] bg-muted">
        {resolveImage(book) ? (
          <Image
            src={resolveImage(book)}
            alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
            className="w-full h-full object-cover"
            fittingType="fill"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <BookOpen className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/20 to-transparent" />
        <div className="absolute top-2.5 right-2.5 w-12 h-12 rounded-full bg-accent text-accent-foreground flex items-center justify-center soft-shadow border-2 border-card">
          <Award className="w-6 h-6" />
        </div>
        <div className="absolute bottom-0 left-0 right-0 p-3">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-accent">
            <CheckCircle2 className="w-3.5 h-3.5" /> Completed
          </div>
          <h3 className="font-bold leading-tight text-primary-foreground line-clamp-2 mt-0.5">{book.title}</h3>
        </div>
      </div>
      {date && (
        <div className="px-3 py-2 text-xs text-muted-foreground text-center font-medium">Earned {date}</div>
      )}
    </Link>
  );
}