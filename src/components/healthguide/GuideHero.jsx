import React from "react";

// The book's front page: what it is, who wrote it, and who checked the medicine.
// An edition (for example the Telugu volume) can replace the wording.
export default function GuideHero({ edition }) {
  return (
    <section className="guide-hero">
      <div className="guide-hero-inner">
        <h1 className="guide-hero-title">{edition?.title || "Complete Health and Fitness Guide"}</h1>
        <p className="guide-hero-sub">
          {edition?.subtitle ||
            "Science-Based Nutrition, Movement, and Holistic Wellness for Lasting Transformation"}
        </p>
        <p className="guide-hero-author">{edition?.author || "Rao Marupudi"}</p>
        <p className="guide-hero-credits">
          {edition?.credits ||
            "With clinical guidance from Sam R. Marupudi, MD · Neena Marupudi, MD · Nandhini Marupudi, MD · Neelima Marupudi, MD."}
        </p>
      </div>
    </section>
  );
}