import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import BookCover from "@/components/shared/BookCover";
import { bookPath } from "@/lib/bookFilters";

// Who wrote this book, in a few lines, with a handful of their other titles
// underneath so a parent who liked one story can find the rest. The bio and the
// photo come from the author's own profile (lib/authors), the same copy the
// profile page and the homepage show. Renders nothing for a name that is not one
// of the site's authors, so no book ever carries a made-up bio.
export default function AuthorSpotlight({ profile, titles = [] }) {
  if (!profile) return null;
  const initials =
    profile.initials ||
    String(profile.name || "")
      .split(/\s+/)
      .map((part) => part[0] || "")
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <section
      aria-labelledby="author-spotlight"
      className="mt-12 rounded-3xl border border-border bg-muted/40 p-6 sm:p-8"
    >
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
        Author spotlight
      </p>

      <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-start">
        <div className="w-24 h-24 shrink-0 overflow-hidden rounded-2xl border border-border bg-card">
          {profile.photoUrl ? (
            <Image
              src={profile.photoUrl}
              alt={`Portrait of ${profile.name}`}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-heading text-2xl text-author-ink">
              {initials}
            </span>
          )}
        </div>

        <div className="min-w-0">
          <h2 id="author-spotlight" className="text-2xl font-extrabold text-foreground">
            <Link to={profile.href} className="hover:text-primary transition-colors">
              {profile.name}
            </Link>
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{profile.role}</p>
          <p className="mt-3 text-foreground/80 leading-relaxed">{profile.blurb}</p>
          <Link
            to={profile.href}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
          >
            Read the full profile <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {titles.length > 0 && (
        <div className="mt-8">
          <h3 className="mb-4 text-sm font-bold text-foreground">
            More titles by {profile.name}
          </h3>
          <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
            {titles.map((book) => (
              <Link key={book.id} to={bookPath(book)} className="group">
                <div className="aspect-[2/3] overflow-hidden rounded-xl border border-border bg-muted">
                  <BookCover record={book} title={book.title} zoom />
                </div>
                <h4 className="mt-2.5 line-clamp-2 text-sm font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
                  {book.title}
                </h4>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}