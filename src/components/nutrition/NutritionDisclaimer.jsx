import React from "react";

// The one disclaimer every nutrition surface shows, worded exactly as agreed.
// No person is named or credentialed on the site, so no nutrition page claims a
// dietitian wrote it. A "Reviewed by" line appears only when both the reviewer's
// name and the review date are stored in Admin > Site; while either is empty,
// nothing is claimed.
export default function NutritionDisclaimer({ className = "", reviewer = "", reviewedOn = "" }) {
  const name = String(reviewer || "").trim();
  const date = String(reviewedOn || "").trim();
  const showReviewer = name !== "" && date !== "";

  return (
    <div className={className}>
      <p>Nutrition tips are general information for families, not medical advice.</p>
      {showReviewer && (
        <p className="mt-1 text-xs">
          Reviewed by {name} · {date}
        </p>
      )}
    </div>
  );
}