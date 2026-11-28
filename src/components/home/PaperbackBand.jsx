import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ShoppingBag } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { withoutRestrictedBooks } from "@/lib/restrictedBooks";

// "Shop our paperbacks" band: print editions live on Amazon, linked from each
// book page. Shows a few real covers beside the call to action.
export default function PaperbackBand() {
  const [covers, setCovers] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows = await base44.entities.Book.filter({ isPublished: true }, "sortOrder", 6).catch(() => []);
      if (!cancelled) {
        setCovers(
          withoutRestrictedBooks(withoutArchivedDuplicates(rows))
            .filter((b) => resolveImage(b))
            .slice(0, 3)
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="border-y border-border bg-secondary/40">
      <div className="container-pad mx-auto max-w-pad py-16">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
              <ShoppingBag className="w-3.5 h-3.5" /> Print editions
            </span>
            <h2 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground text-balance">
              Shop our paperbacks
            </h2>
            <p className="mt-3 text-muted-foreground max-w-xl">
              Every story is made to be held. Each book page carries the link to its paperback edition on
              Amazon, alongside the free Read for Me version for your family.
            </p>
            <Link
              to="/books?format=paperback"
              className="mt-6 inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
            >
              Browse the library <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="flex items-center justify-center gap-4">
            {covers.length > 0 ? (
              covers.map((book, i) => (
                <Link
                  key={book.id}
                  to={`/books/${book.slug || book.id}`}
                  className={`flex-1 min-w-0 max-w-[8rem] sm:max-w-[10rem] aspect-[2/3] rounded-xl overflow-hidden bg-muted border border-border soft-shadow hover:-translate-y-1 transition-transform duration-300 ${
                    i === 1 ? "sm:-mt-6" : ""
                  }`}
                >
                  <Image
                    src={resolveImage(book)}
                    alt={`Cover of ${book.title}${book.author ? ` by ${book.author}` : ""}`}
                    className="w-full h-full object-cover"
                    fittingType="fill"
                  />
                </Link>
              ))
            ) : (
              <div className="w-40 aspect-[2/3] rounded-xl bg-muted flex items-center justify-center text-muted-foreground/40">
                <BookOpen className="w-10 h-10" strokeWidth={1.5} />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}