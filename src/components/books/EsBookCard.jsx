import React from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { BookOpen } from "lucide-react";
import { spanishAgeLabel } from "@/lib/spanishAge";
import { authorCreditName } from "@/lib/authors";

// One book on the Spanish shelf. It links to the book's Spanish page, and the
// title it shows is the Spanish title the record carries.
export default function EsBookCard({ book }) {
  const title = book.esTitle || book.title;
  const ages = spanishAgeLabel(book);

  return (
    <Link
      to={`/es/${book.slug || book.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card soft-shadow transition-transform duration-300 hover:-translate-y-1"
    >
      <div className="relative aspect-[2/3] overflow-hidden bg-muted">
        {book.coverImageUrl ? (
          <Image
            src={book.coverImageUrl}
            alt={`Portada de ${title}`}
            className="h-full w-full"
            fittingType="fill"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <BookOpen className="h-8 w-8" strokeWidth={1.5} />
          </div>
        )}
        <span className="absolute right-3 top-3 rounded-full bg-primary/90 px-2.5 py-1 text-[11px] font-bold text-primary-foreground backdrop-blur">
          Español
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-base font-bold leading-tight text-foreground transition-colors group-hover:text-primary">
          {title}
        </h3>
        {authorCreditName(book.author) && (
          <p className="mt-1 text-sm text-muted-foreground">{authorCreditName(book.author)}</p>
        )}
        {ages && <p className="mt-2 text-xs font-semibold text-muted-foreground">{ages}</p>}
      </div>
    </Link>
  );
}