import React from "react";
import { applySeo } from "@/lib/seo";
import { useHomeData } from "@/hooks/useHomeData";
import SiteHeader from "@/components/home/SiteHeader";
import Hero from "@/components/home/Hero";
import HomeAppsBand from "@/components/home/HomeAppsBand";
import FeaturedTrustGallery from "@/components/home/FeaturedTrustGallery";
import RecommendedByBand from "@/components/home/RecommendedByBand";
import MembershipSummary from "@/components/home/MembershipSummary";
import SeriesStrip from "@/components/home/SeriesStrip";
import AgeBandSignup from "@/components/newsletter/AgeBandSignup";
import PrivacyNote from "@/components/home/PrivacyNote";
import AuthorSection from "@/components/home/AuthorSection";
import ContactSection from "@/components/home/ContactSection";
import SiteFooter from "@/components/home/SiteFooter";
import LibraryCountStrip from "@/components/home/LibraryCountStrip";
import BookCountNote from "@/components/shared/BookCountNote";
import TestimonialsSection from "@/components/reviews/TestimonialsSection";
import PickOfTheMonth from "@/components/home/PickOfTheMonth";
import ContinueReadingShelf from "@/components/home/ContinueReadingShelf";
import JustAddedShelf from "@/components/books/JustAddedShelf";

// Nine sections, in the order the page argues its case: what we are, what makes
// the read-along different (a sample you can try), the four pillars, the proof
// (top-rated books and printables), the membership, the series, the free starter
// with the privacy promise, then the authors and a way to reach us. The full
// catalogues live one link away rather than on this page.
export default function Home() {
  React.useEffect(() => {
    applySeo({
      title: "Read, read along stories, chapter books, printables, coloring activity books, digital packs, and safety tools for ages 3 and up.",
      description:
        "Read-along stories, printables and safety tools for ages 3-12: original illustrated books your child can read along with, free printable activities and family safety guides.",
      path: "/",
    });
  }, []);
  const { setting, books, counts, freeBook, rating, heroBookIds = [] } = useHomeData();

  return (
    <div className="min-h-screen bg-background text-foreground pb-16 md:pb-0">
      <SiteHeader />
      <main>
        <Hero
          setting={setting}
          counts={counts}
          freeBook={freeBook}
          rating={rating}
          books={books}
        />
        {/* Counts sit under the headline and the first button, so they no longer
            push Start reading free below the fold. */}
        <div className="container-pad mx-auto max-w-pad">
          <LibraryCountStrip counts={counts} />
          <BookCountNote counts={counts} className="mt-2" />
        </div>
        {/* Six shelves, each with a way to see the rest. */}
        <ContinueReadingShelf />
        <PickOfTheMonth />
        <JustAddedShelf className="mt-12" />
        <RecommendedByBand />
        <SeriesStrip />
        <FeaturedTrustGallery excludeBookIds={heroBookIds} />
        {/* Coming-soon apps stay until the other worker's item 6 moves them. */}
        <HomeAppsBand setting={setting} />
        <MembershipSummary />
        <section className="bg-background">
          <div className="container-pad mx-auto max-w-pad py-12 md:py-16">
            <AgeBandSignup source="home" variant="bare" />
            <PrivacyNote variant="bare" />
          </div>
        </section>
        {/* Real quotes only: the section renders nothing until three are approved. */}
        <TestimonialsSection />
        <AuthorSection setting={setting} />
        <ContactSection setting={setting} />
      </main>
      <SiteFooter setting={setting} />
    </div>
  );
}