import React from "react";
import { applySeo } from "@/lib/seo";
import { useHomeData } from "@/hooks/useHomeData";
import SiteHeader from "@/components/home/SiteHeader";
import Hero from "@/components/home/Hero";
import TrainYourBrainBand from "@/components/home/TrainYourBrainBand";
import HearTheDifference from "@/components/home/HearTheDifference";
import PillarsBundle from "@/components/home/PillarsBundle";
import HomeAppsBand from "@/components/home/HomeAppsBand";
import FeaturedTrustGallery from "@/components/home/FeaturedTrustGallery";
import RecommendedByBand from "@/components/home/RecommendedByBand";
import ReadingGallery from "@/components/home/ReadingGallery";
import MembershipSummary from "@/components/home/MembershipSummary";
import SeriesStrip from "@/components/home/SeriesStrip";
import AgeBandSignup from "@/components/newsletter/AgeBandSignup";
import PrivacyNote from "@/components/home/PrivacyNote";
import AuthorSection from "@/components/home/AuthorSection";
import ContactSection from "@/components/home/ContactSection";
import NewsletterBar from "@/components/newsletter/NewsletterBar";
import SiteFooter from "@/components/home/SiteFooter";
import TestimonialsSection from "@/components/reviews/TestimonialsSection";
import FreeWeekButton from "@/components/membership/FreeWeekButton";
import TrustStrip from "@/components/home/TrustStrip";
import HowItWorks from "@/components/home/HowItWorks";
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
      title: "Family safety, children's books & printables",
      description:
        "Read-along picture books, country-aware family safety sheets and age-banded weekly menus for ages 3 to 12, all in one calm place.",
      path: "/",
    });
  }, []);
  const { setting, books, counts, freeBook, rating, loading } = useHomeData();

  const heroBookIds = React.useMemo(() => (books || []).map((book) => book.id), [books]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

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
        {/* The promise in three facts, the whole strip linking to the privacy page. */}
        <TrustStrip />
        {/* The three steps a family takes, each linking to the page it names. */}
        <HowItWorks />
        {/* The free week, one tap from the top of the page: the READFREE7 code is
            applied for the visitor, with no card and no plan. */}
        <section className="container-pad mx-auto max-w-pad pb-4">
          <FreeWeekButton />
        </section>
        {/* Where this reader left off (device progress only), the month's pick,
            then the newest titles — each one hides itself when it has nothing. */}
        <ContinueReadingShelf />
        <PickOfTheMonth />
        <JustAddedShelf className="mt-12" />
        {/* The printed Train Your Brain carries a QR code to this site, so its
            page has one clear door on the home page. */}
        <TrainYourBrainBand />
        <HearTheDifference />
        <PillarsBundle />
        {/* The three paid family apps sit below the pillars, in their own
            section — never in the hero. */}
        <HomeAppsBand setting={setting} />
        <FeaturedTrustGallery excludeBookIds={heroBookIds} publishedBookCount={counts?.stories} />
        {/* A parent picks the band their child reads in and the shelf follows. */}
        <RecommendedByBand />
        <ReadingGallery />
        <MembershipSummary />
        <SeriesStrip />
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
        {/* New titles and printables, at the foot of the page: one email field. */}
        <section className="bg-background">
          <div className="container-pad mx-auto max-w-pad pb-12 md:pb-16">
            <NewsletterBar source="home" />
          </div>
        </section>
      </main>
      <SiteFooter setting={setting} />
    </div>
  );
}