import React, { useEffect, useState } from "react";
import { Quote, Star } from "lucide-react";
import { fetchTestimonials, MIN_TESTIMONIALS, starsOf } from "@/lib/testimonials";

// "What families and teachers say". Every word is a real quote an admin has
// approved; nothing is generated. The whole section stays off the page until at
// least three approved quotes exist, so it never shows a token sample.
export default function TestimonialsSection({ className = "" }) {
  const [quotes, setQuotes] = useState([]);

  useEffect(() => {
    let cancelled = false;
    fetchTestimonials()
      .then((items) => {
        if (!cancelled) setQuotes(items);
      })
      .catch(() => {
        if (!cancelled) setQuotes([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (quotes.length < MIN_TESTIMONIALS) return null;

  return (
    <section className={`container-pad mx-auto max-w-pad py-12 md:py-16 ${className}`}>
      <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
        What families and teachers say
      </h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Words from people who use the library, shared with their permission.
      </p>
      <ul className="mt-6 grid gap-5 md:grid-cols-3">
        {quotes.map((item) => {
          const stars = starsOf(item.rating);
          return (
            <li
              key={item.id}
              className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 soft-shadow"
            >
              <Quote className="h-5 w-5 text-primary/60" aria-hidden="true" />
              {stars > 0 && (
                <span className="mt-2 flex items-center gap-0.5" aria-label={`${stars} out of 5 stars`}>
                  {Array.from({ length: stars }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current text-accent" aria-hidden="true" />
                  ))}
                </span>
              )}
              <p className="mt-3 flex-1 text-sm leading-relaxed text-foreground/85">
                &ldquo;{item.quote}&rdquo;
              </p>
              <p className="mt-4 text-sm font-bold text-foreground">{item.name}</p>
              {String(item.role || "").trim() && (
                <p className="text-xs text-muted-foreground">{item.role}</p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}