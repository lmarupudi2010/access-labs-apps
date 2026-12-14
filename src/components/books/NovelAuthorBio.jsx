import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Image } from "@/components/ui/image";

// A dedicated introduction to the person behind a novel, shown on the book page
// above the author spotlight. It is laid out as plain page content — the same
// heading and reading type as "About this book" — so it sits in the page rather
// than in a card of its own.
export default function NovelAuthorBio({ profile }) {
  if (!profile) return null;

  const paragraphs =
    Array.isArray(profile.novelBio) && profile.novelBio.length > 0
      ? profile.novelBio
      : [profile.blurb].filter(Boolean);
  if (paragraphs.length === 0) return null;

  const initials =
    profile.initials ||
    String(profile.name || "")
      .split(/\s+/)
      .map((part) => part[0] || "")
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <section aria-labelledby="about-the-author" className="mt-12 max-w-3xl">
      <h2 id="about-the-author" className="text-2xl font-extrabold text-foreground mb-4">
        About the author
      </h2>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-border bg-muted">
          {profile.photoUrl ? (
            <Image
              src={profile.photoUrl}
              alt={`Portrait of ${profile.name}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-heading text-xl text-author-ink">
              {initials}
            </span>
          )}
        </div>

        <div className="min-w-0">
          <p className="font-heading text-lg font-bold leading-snug text-foreground">
            <Link to={profile.href} className="transition-colors hover:text-primary">
              {profile.name}
            </Link>
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {profile.novelRole || profile.role}
          </p>

          <div className="mt-3 space-y-3 text-lg leading-relaxed text-foreground/80">
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>

          <Link
            to={profile.href}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-accent"
          >
            Read the full profile <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}