import React from "react";

// The one disclaimer every nutrition surface shows. No person is named or
// credentialed on the site, so no nutrition page claims a dietitian wrote it —
// the guidance is framed as general family information and points to a
// professional for individual needs. Kept in one place so the wording cannot
// drift between the Nutrition Corner and the nutrition guide pages.
export default function NutritionDisclaimer({ className = "" }) {
  return (
    <p className={className}>
      Nutrition tips are general information for families, not medical advice. Talk to your child's
      doctor or a registered dietitian about specific needs.
    </p>
  );
}