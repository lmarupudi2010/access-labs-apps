import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Clock, ExternalLink, Headphones, GraduationCap } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { ageText, readAlongPath, readingMinutes, themeLabel, themeTags } from "@/lib/bookFilters";
import { formatPaperPrice } from "@/lib/bookPricing";

// Book page hero: cover, title, badges, themes, the Read for Me button into the
// existing /read-along/{id} reader, and the Amazon paperback link (hidden while
// amazon_url is empty).
export default function BookHeroPanel({ book }) {
  const tags = themeTags(book);
  const minutes = readingMinutes(book);
  const amazon = String(book.amazon_url || "").trim();

  return (
    <div className="grid md:grid-cols-[300px_1fr] gap-8 md:gap-12 items-start">
      <div className="rounded-2xl overflow-hidden bg-muted soft-shadow h-96">
        {book.coverImageUrl ? (
          <Image
            src={book.coverImageUrl}
            alt={book.title}
            className="w-full h-full object-contain"
            fittingType="fit"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <BookOpen className="w-12 h-12" strokeWidth={1.5} />
          </div>
        )}
      </div>

      <div>
        {hasText(book.category) && (
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
            {book.category}
          </span>
        )}
        <h1 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground leading-tight text-balance">
          {book.title}
        </h1>
        {hasText(book.author) && <p className="mt-2 text-muted-foreground">by {book.author}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          {hasText(ageText(book)) && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <GraduationCap className="w-4 h-4 text-primary" /> {ageText(book)}
            </span>
          )}
          {minutes > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-primary" /> ~{minutes} min read-aloud
            </span>
          )}
        </div>

        {hasText(book.short_description) && (
          <p className="mt-5 text-lg text-foreground/80 leading-relaxed">{book.short_description}</p>
        )}

        {tags.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {tags.map((t) => (
              <Link
                key={t}
                to={`/books?theme=${t}`}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-card border border-border text-foreground/80 hover:border-primary hover:text-primary transition-colors"
              >
                {themeLabel(t)}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            to={readAlongPath(book)}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
          >
            <Headphones className="w-5 h-5" /> Read for Me
          </Link>
          {hasText(amazon) && (
            <a
              href={amazon}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-card border border-border text-foreground font-semibold hover:border-primary/40 transition-colors"
            >
              Buy the paperback on Amazon · {formatPaperPrice(book)} <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Read for Me opens the full-screen reader with narration; titles with read-along timing also highlight the words as they are read.
        </p>
      </div>
    </div>
  );
}