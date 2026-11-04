import React from "react";

// One author entry in the "Meet the Authors" section: a cream monogram disc
// where the portrait used to sit, the author's name as a heading, and their
// description as body copy — same card surface and spacing as the section.
export default function AuthorCard({ monogram, name, description }) {
  return (
    <article className="rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-8 md:p-10 soft-shadow-lg text-primary-foreground flex flex-col items-center text-center">
      <div
        aria-hidden="true"
        className="w-28 h-28 rounded-full bg-background border-4 border-accent/40 mb-5 soft-shadow flex items-center justify-center font-heading text-3xl font-extrabold tracking-wider text-author-ink select-none"
      >
        {monogram}
      </div>
      <h3 className="text-2xl font-extrabold text-balance">{name}</h3>
      <p className="mt-3 text-primary-foreground/85 leading-relaxed">{description}</p>
    </article>
  );
}