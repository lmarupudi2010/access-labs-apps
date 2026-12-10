import React from "react";
import { Link } from "react-router-dom";
import { Download, Pencil } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";

// A collection that is sold as separate parts (Book.parts): one card per part,
// with its cover, what it contains, how many pages, and its own PDF. The whole
// section is hidden while the record has no parts, and for every other book.
export default function BookParts({ parts, book }) {
  const items = Array.isArray(parts) ? parts.filter((part) => part && hasText(part.label)) : [];
  if (items.length === 0) return null;

  return (
    <section className="mt-12 max-w-5xl">
      <h2 className="text-2xl md:text-3xl font-extrabold text-foreground mb-6">Parts</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((part, index) => {
          const pdf = String(part.pdfUrl || "").trim();
          const cover = String(part.coverImageUrl || "").trim();
          return (
            <div
              key={`${part.label}-${index}`}
              className="rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col"
            >
              <div className="block aspect-[4/5] bg-muted overflow-hidden">
                {cover ? (
                  <Image
                    src={cover}
                    alt={`${part.label} cover`}
                    className="w-full h-full object-cover"
                    fittingType="fill"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-primary bg-gradient-to-br from-accent/15 via-primary/10 to-accent/10">
                    <span className="text-sm font-semibold">{part.label}</span>
                  </div>
                )}
              </div>
              <div className="p-5 flex flex-col flex-1">
                <h3 className="font-bold text-foreground leading-tight">{part.label}</h3>
                {hasText(part.books) && (
                  <p className="mt-2 text-sm text-muted-foreground flex-1">{part.books}</p>
                )}
                {Number(part.pages) > 0 && (
                  <p className="mt-2 text-sm font-semibold text-foreground">
                    {Number(part.pages)} pages
                  </p>
                )}
                {pdf && (
                  <div className="mt-4 flex flex-col gap-2">
                    <a
                      href={pdf}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                    >
                      <Download className="w-4 h-4" /> Download Part PDF
                    </a>
                    {book?.slug && (
                      <Link
                        to={`/draw/${encodeURIComponent(book.slug)}/${index + 1}`}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary font-semibold hover:bg-primary/10 transition-colors"
                      >
                        <Pencil className="w-4 h-4" /> Draw on screen
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}