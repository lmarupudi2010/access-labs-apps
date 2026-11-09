import React from "react";
import { applySeo } from "@/lib/seo";
import { useHomeData } from "@/hooks/useHomeData";
import SiteHeader from "@/components/home/SiteHeader";
import Hero from "@/components/home/Hero";
import TrustBar from "@/components/home/TrustBar";
import PrivacyNote from "@/components/home/PrivacyNote";
import ContentTotals from "@/components/home/ContentTotals";
import PillarsBundle from "@/components/home/PillarsBundle";
import SpotlightGallery from "@/components/home/SpotlightGallery";
import AppsSection from "@/components/home/AppsSection";
import BooksSection from "@/components/home/BooksSection";
import FeaturedBooksCarousel from "@/components/home/FeaturedBooksCarousel";
import SeriesStrip from "@/components/home/SeriesStrip";
import AgeBandSignup from "@/components/newsletter/AgeBandSignup";
import PaperbackBand from "@/components/home/PaperbackBand";
import ReadingGallery from "@/components/home/ReadingGallery";
import DigitalProductsSection from "@/components/home/DigitalProductsSection";
import PrintablesSection from "@/components/home/PrintablesSection";
import RecommendedByAge from "@/components/home/RecommendedByAge";
import RecommendedForYou from "@/components/home/RecommendedForYou";
import BlogSection from "@/components/home/BlogSection";
import AuthorSection from "@/components/home/AuthorSection";
import FeaturedTrustGallery from "@/components/home/FeaturedTrustGallery";
import ContactSection from "@/components/home/ContactSection";
import SiteFooter from "@/components/home/SiteFooter";

export default function Home() {
  React.useEffect(() => {
    applySeo({
      title: "Family safety, children's books & printables",
      description:
        "Picture books, country-aware family safety sheets and age-banded weekly menus for ages 3 to 12, all in one calm, ad-free place.",
      path: "/",
    });
  }, []);
  const { setting, apps, books, digital, printables, posts, publishedBookCount, productCount, safetyPrintableCount, weeklyMenuCount, printableCount, pageCount, ageMin, ageMax, rating, loading } = useHomeData();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main>
        <Hero
          setting={setting}
          publishedBookCount={publishedBookCount}
          rating={rating}
          books={books}
          ageCoverage={ageMin === null || ageMax === null ? null : { min: ageMin, max: ageMax }}
        />
        <TrustBar setting={setting} />
        {/* The featured spotlight: our highest-rated books and most-downloaded
            resources, first thing under the hero so it lands immediately. */}
        <FeaturedTrustGallery />
        <PrivacyNote />
        <ContentTotals bookCount={publishedBookCount} safetyCount={safetyPrintableCount} menuCount={weeklyMenuCount} pageCount={pageCount} />
        <PillarsBundle />
        <SpotlightGallery apps={apps} books={books} />
        <FeaturedBooksCarousel />
        <SeriesStrip />
        <AgeBandSignup source="home" />
        <AppsSection setting={setting} apps={apps} />
        <BooksSection setting={setting} books={books} />
        <ReadingGallery />
        <DigitalProductsSection setting={setting} items={digital} />
        <PrintablesSection setting={setting} items={printables} />
        <PaperbackBand />
        <RecommendedByAge />
        <RecommendedForYou />
        <BlogSection setting={setting} posts={posts} />
        <AuthorSection setting={setting} />
        <ContactSection setting={setting} />
      </main>
      <SiteFooter setting={setting} />
    </div>
  );
}