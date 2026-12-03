import React from "react";
import { Image } from "@/components/ui/image";

// One author block in the "Meet the Authors" section. Always a single author:
// avatar (photo, or a deep-green initials disc when there is no photo), the
// author's name as its own heading, the shared subtitle, then their own
// description. Two of these sit side by side — names are never combined.
export default function AuthorCard({ photoUrl, initials, name, subtitle, description }) {
  return (
    <article className="rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-8 md:p-10 soft-shadow-lg text-primary-foreground flex flex-col items-center text-center">
      {photoUrl ? (
        <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-accent/40 mb-5 soft-shadow">
          <Image
            src={photoUrl}
            alt={`Portrait of ${name}`}
            fittingType="fill"
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="w-28 h-28 rounded-full bg-author-ink border-4 border-accent/40 mb-5 soft-shadow flex items-center justify-center font-heading text-3xl font-extrabold tracking-wider text-background select-none"
        >
          {initials}
        </div>
      )}

      <h3 className="text-2xl font-bold text-balance">{name}</h3>
      <div className="mt-1 text-primary-foreground/80">{subtitle}</div>
      {/* Two lines on the home page; the whole card opens the full profile. */}
      <p className="mt-3 line-clamp-2 text-primary-foreground/85 leading-relaxed">{description}</p>
      <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary-foreground underline underline-offset-4">
        Read full bio
      </span>
    </article>
  );
}