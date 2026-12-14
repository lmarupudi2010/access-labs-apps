import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, PenLine } from "lucide-react";
import { Image } from "@/components/ui/image";

// A dedicated introduction to the person behind a novel, shown on the book page
// above the author spotlight. The spotlight lists the rest of their shelf; this
// is the part that makes a reader feel they know the author.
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
    <section
      aria-labelledby="about-the-author"
      className="mt-12 rounded-3xl border border-border bg-card p-6 soft-shadow sm:p-8"
    >
      <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">
        <PenLine className="h-3.5 w-3.5" aria-hidden="true" /> About the author
      </p>

      <div className="mt-5 flex flex-col gap-6 sm:flex-row sm:items-start">
        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full border border-border bg-muted">
          {profile.photoUrl ? (
            <Image
              src={profile.photoUrl}
              alt={`Portrait of ${profile.name}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-heading text-2xl text-author-ink">
              {initials}
            </span>
          )}
        </div>

        <div className="min-w-0">
          <h2 id="about-the-author" className="font-display text-2xl font-extrabold text-foreground">
            <Link to={profile.href} className="transition-colors hover:text-primary">
              {profile.name}
            </Link>
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{profile.novelRole || profile.role}</p>

          <div className="mt-3 space-y-3 text-foreground/80 leading-relaxed">
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>

          <Link
            to={profile.href}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-accent"
          >
            Read the full profile <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}