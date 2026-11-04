import React from "react";
import NewsletterSignup from "@/components/home/NewsletterSignup";

// Newsletter band for the blog pages. Reuses the footer signup (same backend
// function, consent tick and honeypot) in its light variant, so parents reading
// an article can subscribe without scrolling to the footer.
export default function BlogNewsletterSignup() {
  return (
    <section className="rounded-3xl border border-border bg-secondary/50 p-8 md:p-10">
      <h2 className="text-2xl md:text-3xl font-extrabold text-foreground text-balance">
        New books and printables, straight to your inbox
      </h2>
      <p className="mt-2 text-muted-foreground max-w-lg">
        One short email when something new arrives for your family. No spam, unsubscribe any time.
      </p>
      <NewsletterSignup variant="light" showHeading={false} />
    </section>
  );
}