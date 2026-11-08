import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import { useStoreBuild } from "@/components/store/StoreModeProvider";

// The books a printable pairs with. The Amazon button appears only for books
// that really have an amazon_url, and the whole section hides when a printable
// has no related books yet.
export default function SafetyRelatedBooks({ bookIds }) {
  const idList = (bookIds || []).join(",");
  const storeBuild = useStoreBuild();
  const [books, setBooks] = useState([]);

  useEffect(() => {
    const ids = idList ? idList.split(",").filter(Boolean) : [];
    if (!ids.length) {
      setBooks([]);
      return;
    }
    let cancelled = false;
    Promise.all(ids.map((id) => base44.entities.Book.get(id).catch(() => null))).then((rows) => {
      if (!cancelled) setBooks(rows.filter((b) => b && b.isPublished));
    });
    return () => {
      cancelled = true;
    };
  }, [idList]);

  if (!books.length) return null;

  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-extrabold text-foreground mb-5">
        Read this together
      </h2>
      <div className="grid sm:grid-cols-2 gap-4">
        {books.map((book) => {
          const bookHref = book.slug ? `/books/${book.slug}` : "/books";
          return (
            <div key={book.id} className="flex gap-4 rounded-2xl bg-card border border-border p-4">
              <Link to={bookHref} className="w-20 h-28 shrink-0 rounded-xl overflow-hidden bg-muted">
                {resolveImage(book) ? (
                  <Image
                    src={resolveImage(book)}
                    alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
                    className="w-full h-full object-cover"
                    fittingType="fill"
                  />
                ) : null}
              </Link>
              <div className="min-w-0 flex flex-col">
                <h3 className="font-bold text-foreground leading-tight">{book.title}</h3>
                {book.ageRange ? (
                  <p className="mt-1 text-xs text-muted-foreground">Ages {book.ageRange}</p>
                ) : null}
                <div className="mt-auto pt-3 flex flex-wrap gap-2">
                  <Link
                    to={bookHref}
                    className="px-3.5 py-2 rounded-xl bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 transition-colors"
                  >
                    About the book
                  </Link>
                  {book.amazon_url && !storeBuild ? (
                    <a
                      href={book.amazon_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Buy paperback
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}