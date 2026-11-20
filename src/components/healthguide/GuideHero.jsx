import React from "react";

// The book's front page: what it is, who wrote it, and who checked the medicine.
export default function GuideHero() {
  return (
    <section className="guide-hero">
      <div className="guide-hero-inner">
        <h1 className="guide-hero-title">Complete Health and Fitness Guide</h1>
        <p className="guide-hero-sub">
          Science-Based Nutrition, Movement, and Holistic Wellness for Lasting Transformation
        </p>
        <p className="guide-hero-author">Rao Marupudi</p>
        <p className="guide-hero-credits">
          With clinical guidance from Sam R. Marupudi, MD · Neena Marupudi, MD · Nandhini Marupudi, MD
          · Neelima Marupudi, MD.
        </p>
      </div>
    </section>
  );
}