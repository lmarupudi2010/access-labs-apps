import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, FileText } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// One guide (parent & teacher article) in a list. Shows the stories (Books)
// and printables the guide pairs with, when those related records exist.
export default function GuideCard({ guide, booksById = {}, printablesById = {} }) {
  const guideHref = `/guides/${guide.slug || guide.id}`;
  const relatedBooks = (guide.related_books || []).map((id) => booksById[id]).filter(Boolean);
  const relatedPrintables = (guide.related_printables || []).map((id) => printablesById[id]).filter(Boolean);
  const hasRelated = relatedBooks.length > 0 || relatedPrintables.length > 0;

  return (
    <div className="group relative rounded-2xl bg-card border border-border soft-shadow p-6 flex flex-col h-full hover:-translate-y-1 hover:border-coral/40 transition-all duration-300">
      {/* Stretched click target so the whole card opens the guide. */}
      <Link to={guideHref} className="absolute inset-0 rounded-2xl" aria-label={`Read guide: ${guide.title}`} />

      {hasText(guide.theme) && (
        <span className="relative inline-block self-start px-3 py-1 rounded-full text-[11px] font-bold bg-coral/10 text-coral">
          {guide.theme}
        </span>
      )}
      <h3 className="relative mt-4 text-xl font-bold text-foreground leading-snug">{guide.title}</h3>
      {hasText(guide.summary) && (
        <p className="relative mt-3 text-muted-foreground flex-1 line-clamp-4">{guide.summary}</p>
      )}

      {hasRelated && (
        <div className="relative mt-4 pt-4 border-t border-border space-y-3">
          {relatedBooks.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                <BookOpen className="w-3 h-3" /> Stories
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {relatedBooks.map((b) => (
                  <Link
                    key={b.id}
                    to={`/books/${b.slug || b.id}`}
                    className="relative z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                  >
                    {b.title}
                  </Link>
                ))}
              </div>
            </div>
          )}
          {relatedPrintables.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                <FileText className="w-3 h-3" /> Printables
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {relatedPrintables.map((p) => (
                  <Link
                    key={p.id}
                    to={`/catalog/printables/${p.id}`}
                    className="relative z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-accent/15 text-accent-foreground hover:bg-accent/25 transition-colors"
                  >
                    {p.title}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <span className="relative mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:text-coral transition-colors">
        Read the guide <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </span>
    </div>
  );
}