import React from "react";
import AgeBandSignup from "@/components/newsletter/AgeBandSignup";

// Starter band for the blog pages. Renders the same sign-up as every other
// placement, so a reader subscribes to the band's free read-along and printable
// without scrolling to the footer.
export default function BlogNewsletterSignup() {
  return (
    <section className="rounded-3xl border border-border bg-secondary/50 p-4 sm:p-6">
      <AgeBandSignup variant="bare" source="blog" />
    </section>
  );
}