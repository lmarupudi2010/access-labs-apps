// The welcome series' four steps are driven by these two shared modules.
// Server side: base44/shared/ageStarters.ts. Client side: src/lib/ageStarters.js.
// Keep the slugs in both files in step.
//
// Band ids and labels come from the one site-wide list, so a starter band can
// never be written differently from the band a parent picked elsewhere. Only the
// bands that actually have a starter are offered.

import { AGE_BAND_IDS, AGE_BAND_LABELS } from "@/lib/ageBands";

// The free starter each band gets: the read-along book slug and the printable slug.
// Chosen from items that are already free on the site.
export const STARTER_SLUGS = {
  "3-5": { readAlongSlug: "the-friendship-tree", printableSlug: "amazing-me-free-printables-v02" },
  "6-8": { readAlongSlug: "the-clever-little-ant", printableSlug: "amazing-me-free-printables-v05" },
  "9-12": { readAlongSlug: null, printableSlug: "amazing-me-free-printables-v07" },
};

export const AGE_BANDS = AGE_BAND_IDS.filter((band) => STARTER_SLUGS[band]);

export const BAND_LABELS = AGE_BAND_LABELS;

export function bandLabel(band) {
  return AGE_BAND_LABELS[band] || "";
}