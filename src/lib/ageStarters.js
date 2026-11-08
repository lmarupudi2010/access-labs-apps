// The welcome series' four steps are driven by these two shared modules.
// Server side: base44/shared/ageStarters.ts. Client side: src/lib/ageStarters.js.
// Keep the slugs in both files in step.

export const AGE_BANDS = ["3-5", "6-8", "9-12"];

export const BAND_LABELS = {
  "3-5": "Ages 3\u20135",
  "6-8": "Ages 6\u20138",
  "9-12": "Ages 9\u201312",
};

// The free starter each band gets: the read-along book slug and the printable slug.
// Chosen from items that are already free on the site.
export const STARTER_SLUGS = {
  "3-5": { readAlongSlug: "the-friendship-tree", printableSlug: "amazing-me-free-printables-v02" },
  "6-8": { readAlongSlug: "the-clever-little-ant", printableSlug: "amazing-me-free-printables-v05" },
  "9-12": { readAlongSlug: null, printableSlug: "amazing-me-free-printables-v07" },
};

export function bandLabel(band) {
  return BAND_LABELS[band] || "";
}